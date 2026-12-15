// ERA HOP — the pure simulation (#7422). Time Pilot's laws (Konami, arcade,
// 1982), our own cast: CANARY the biplane of the CANOPY YEARS, TERN the jet
// of the MACH YEARS, PHOENIX the alien craft of the PHOENIX YEARS, the HORNET
// scouts, and the CHRONO RING's two hops.
//
// No DOM in here and no Math.random — every random the sim consumes comes
// from the seed (mulberry32), so seed + pad stream => identical hashes (the
// determinism law, docs/GAME-SHELL.md). The shell paints; this file rules.
// Verified with `npm run erahopcheck` (Node, no browser).

export const W = 320
export const H = 224
export const FIXED_DT = 1000 / 60

// The two eras of slice 1 — the flight laws are CONTRACTS: erahopcheck pins
// every number and the ordering between them (canary heavy, tern slick).
//   thrust    px/tick^2 added per axis while the stick holds that axis
//   drag      velocity kept per tick (1 - drag = the drift felt on release)
//   top       speed cap, px/tick
//   fireEvery ticks between bolts while FIRE is held
//   boltSpeed / boltLife   the weapon of the era
//   hornetSpeed / hornetDive  the roster's bite at this altitude
export const ERAS = [
  null,
  { n: 1, name: 'THE CANOPY YEARS', craft: 'CANARY', thrust: 0.075, drag: 0.955, top: 1.9, fireEvery: 16, boltSpeed: 3.2, boltLife: 90, hornetSpeed: 0.9, hornetDive: 0.085 },
  { n: 2, name: 'THE MACH YEARS', craft: 'TERN', thrust: 0.16, drag: 0.985, top: 3.6, fireEvery: 7, boltSpeed: 4.6, boltLife: 110, hornetSpeed: 1.25, hornetDive: 0.12 },
  // Era III — PHOENIX (#7476 item 1, the missing rung): the fastest craft and
  // the hottest gun, but NOT the slicker — the alien drive carries more inertia
  // than the jet's (drag drops back), so era III is a different feel, not just
  // era II with bigger numbers. The table's ordering pins in erahopcheck hold
  // every axis, drag included.
  { n: 3, name: 'THE PHOENIX YEARS', craft: 'PHOENIX', thrust: 0.26, drag: 0.978, top: 5.4, fireEvery: 5, boltSpeed: 6.4, boltLife: 130, hornetSpeed: 1.6, hornetDive: 0.16 },
]

export const LIVES = 3
export const INVULN_TICKS = 120
export const RESPAWN_TICKS = 60
export const WAVE_BONUS = 250
export const HOP_BONUS = 1000
export const KILL_SCORE = 100
// #7476 item 5 — the juice table. A kill inside CHAIN_WINDOW ticks of the
// last one stacks the chain: the (n-1)th extra link pays CHAIN_BONUS x era on
// top of the base kill. Death breaks the chain. And every EXTRA_LIFE_EVERY
// points banked is an extra ship, arcade standard.
export const CHAIN_WINDOW = 90
export const CHAIN_BONUS = 50
export const EXTRA_LIFE_EVERY = 20000

const TAU = Math.PI * 2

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

// The torus: leave one edge, arrive at the opposite one.
export const wrap = (v, size) => ((v % size) + size) % size

// Shortest signed delta on a torus of `size` (the seam-aware way to aim).
export const wrapDelta = (d, size) => wrap(d + size / 2, size) - size / 2

export const torusDist = (ax, ay, bx, by) =>
  Math.hypot(wrapDelta(bx - ax, W), wrapDelta(by - ay, H))

// Wave escalation (the contract): more scouts every wave, capped; faster with
// the wave and with the era.
export const waveCount = (wave) => Math.min(2 + (wave - 1), 6)
export const hornetSpeed = (wave, era) =>
  Math.min(ERAS[era].hornetSpeed + (wave - 1) * 0.06, 1.7)

// The roster (#7476 #2): waves 1-2 are pure HORNET — the win-proof arc is
// untouched. From wave 3 the CHARGER joins (straight-line, locks its heading
// at spawn, never turns); from wave 5 the SAUCER joins (slow arc-cruiser,
// constant turn rate). `roll` is one rng draw per scout, so the roster is a
// pure function of seed + wave.
export const scoutKind = (wave, roll) =>
  wave < 3 ? 'hornet'
    : wave < 5 ? (roll < 0.5 ? 'hornet' : 'charger')
      : roll < 0.4 ? 'hornet' : roll < 0.75 ? 'charger' : 'saucer'

export function makeGame({ seed = 1, duel = false } = {}) {
  return {
    seed: seed >>> 0,
    rng: makeRng(seed),
    tick: 0,
    era: 1,
    wave: 1,
    score: 0,
    lives: LIVES,
    phase: 'play',
    end: null,
    won: false, // the ladder is complete: era III reached (the second hop)
    ringSpent: false,
    ring2Spent: false, // the second ring reopens after era II (#7476 item 1)
    // Duel mode (#7476 item 8): a rival airframe shares the torus. PURELY
    // ADDITIVE — `rival` is null in solo and every rival branch in step() is
    // dead code, so the solo stream (win proof, attract demo, nightly soak)
    // is byte-identical with duel absent. Jon's law: a CPU opponent is the
    // default; two humans is a desktop keyboard option driving the same pads.
    // The rival never era-hops: the ring is a race for the PLAYER's transform;
    // a rival touch only pays the rival its hop bonus.
    rival: duel ? {
      x: W / 2, y: wrap(H / 2 + 70, H), vx: 0, vy: 0,
      heading: -Math.PI / 2,
      alive: true, invuln: 90, respawnIn: 0, fireCd: 0,
      lives: LIVES,
      score: 0,
      hopTaken: false, // the ring bonus is once per ring, for the rival too
    } : null,
    player: {
      x: W / 2, y: H / 2, vx: 0, vy: 0,
      heading: -Math.PI / 2, // nose up at the start
      alive: true, invuln: 90, respawnIn: 0, fireCd: 0,
    },
    bolts: [],
    hornets: [],
    hornetId: 0,
    spawnQueue: waveCount(1),
    spawnCd: 30,
    entryLeft: 0, // scouts still owed to the current formation volley (#7476 #2)
    chain: 0,
    chainT: 0,
    nextExtra: EXTRA_LIFE_EVERY,
    ring: null,
    events: [],
    stats: { kills: 0, deaths: 0, transforms: 0, ticksEra2: 0, ticksEra3: 0 },
  }
}

// Prey law (#7476 item 8): scouts hunt the nearest ALIVE ship. In solo
// `gs.rival` is null and this returns the player unconditionally — the scout
// stream stays byte-identical. In duel a dead ship is not prey; if both are
// down the field falls back to the player's last position.
function nearestShip(gs, x, y) {
  const p = gs.player
  const r = gs.rival
  if (!r) return p
  const rAlive = r.alive && r.respawnIn === 0
  const pAlive = p.alive && p.respawnIn === 0
  if (rAlive && (!pAlive || torusDist(r.x, r.y, x, y) < torusDist(p.x, p.y, x, y))) return r
  return p
}

// One scout enters the field. `edge` >= 0 places it as member `idx` of a
// `count`-strong formation volley along that edge (centre member leads — a
// shallow V); edge -1 is the slice-1 solo entry: one rng draw for the edge,
// one for the spot. Waves 1-2 never reach the volley path, so their rng
// stream — and the win-proof arc — is byte-identical to slice 1.
function spawnScout(gs, idx, count, edge) {
  const kind = gs.wave >= 3 ? scoutKind(gs.wave, gs.rng()) : 'hornet'
  let x, y
  if (edge >= 0) {
    const o = (idx - (count - 1) / 2) * 16
    const lead = o === 0 ? 12 : 2
    if (edge === 0) { x = wrap(W / 2 + o, W); y = lead }
    else if (edge === 1) { x = W - lead; y = wrap(H / 2 + o, H) }
    else if (edge === 2) { x = wrap(W / 2 + o, W); y = H - lead }
    else { x = lead; y = wrap(H / 2 + o, H) }
  } else {
    const e = Math.floor(gs.rng() * 4)
    if (e === 0) { x = gs.rng() * W; y = 2 }
    else if (e === 1) { x = W - 2; y = gs.rng() * H }
    else if (e === 2) { x = gs.rng() * W; y = H - 2 }
    else { x = 2; y = gs.rng() * H }
  }
  const speed = hornetSpeed(gs.wave, gs.era)
  const id = gs.hornetId++
  const h = {
    id, kind, x, y, vx: 0, vy: 0,
    state: 'enter', t: 0, dir: gs.rng() < 0.5 ? 1 : -1,
    speed: kind === 'saucer' ? speed * 0.85 : speed,
    // Every scout eventually breaks off (#7476 item 1): the torus has no
    // edges, so without an expiry a surviving charger or saucer could hold a
    // wave open forever — a stalled field. The life is derived from the id,
    // NOT the rng stream: waves 1-2 stay byte-identical to slice 1.
    life: 1200 + ((id * 137) % 900),
  }
  if (kind === 'charger') {
    // The charger's law: one straight line at the spot the player held when
    // it was launched. It never turns and never dives — dodgeable by reading
    // the launch, unavoidable only by being elsewhere.
    // The lock aims at the nearest ALIVE ship (#7476 item 8) — in solo that
    // is always the player, so the charge stream is byte-identical.
    const t = nearestShip(gs, x, y)
    const dx = wrapDelta(t.x - x, W)
    const dy = wrapDelta(t.y - y, H)
    const d = Math.hypot(dx, dy) || 0.0001
    h.vx = (dx / d) * h.speed
    h.vy = (dy / d) * h.speed
    h.state = 'charge'
  } else if (kind === 'saucer') {
    // The saucer's law: a slow constant-turn arc across the torus. It never
    // homes, never dives — but the arc sweeps ground a straight line misses.
    const a = gs.rng() * Math.PI * 2
    h.vx = Math.cos(a) * h.speed
    h.vy = Math.sin(a) * h.speed
    h.state = 'cruise'
  }
  return h
}

// Where the CHRONO RING opens: as far from the player as the field allows
// (24 tries, break at 70px) — the hop is always a flight, never a formality.
// One rng stream, one placement law, for both rings (#7476 item 1).
function openRing(gs) {
  const p = gs.player
  let x = W / 2, y = H / 2, best = -1
  for (let tries = 0; tries < 24; tries++) {
    const cx = 24 + gs.rng() * (W - 48)
    const cy = 24 + gs.rng() * (H - 48)
    const d = torusDist(cx, cy, p.x, p.y)
    if (d > best) { best = d; x = cx; y = cy }
    if (d > 70) break
  }
  gs.ring = { x, y, t: 0 }
  if (gs.rival) gs.rival.hopTaken = false // a fresh ring is raceable again
  gs.events.push({ t: 'ringSpawn', x, y })
}

function clearWave(gs) {
  gs.score += WAVE_BONUS
  gs.events.push({ t: 'waveClear', wave: gs.wave })
  gs.wave++
  gs.spawnQueue = waveCount(gs.wave)
  gs.spawnCd = 50
  // Formation entry (#7476 #2): from wave 3 the first min(3, count) scouts
  // fly in together as a shallow V; the rest trickle in staggered as before.
  gs.entryLeft = gs.wave >= 3 ? Math.min(gs.spawnQueue, 3) : 0
  // Era 1, and the ring has not opened yet => the CHRONO RING opens. It stays
  // open until flown through (ringSpent locks the one hop of slice 1).
  if (gs.era === 1 && !gs.ringSpent && !gs.ring) {
    openRing(gs)
  } else if (gs.era === 2 && gs.wave >= 4 && !gs.ring2Spent && !gs.ring) {
    // The second ring (#7476 item 1): once era II is held and wave 4 has been
    // cleared, the CHRONO RING reopens — the ladder's last rung is a flight
    // away, and the transform sequence reads as a real time-machine event.
    openRing(gs)
  }
}

function transform(gs) {
  gs.ring = null
  const toEra = gs.era === 1 ? 2 : 3
  if (toEra === 2) gs.ringSpent = true
  else { gs.ring2Spent = true; gs.won = true } // era III: the ladder is complete
  gs.era = toEra
  gs.score += HOP_BONUS
  gs.stats.transforms++
  gs.player.fireCd = 0
  gs.events.push({ t: 'transform', era: toEra })
}

// The rival touches the CHRONO RING (duel only, #7476 item 8): it pays the
// hop bonus once per ring and nothing else — no ring close, no era change,
// no player transform. The ring stays a flight the player can still take.
function rivalHop(gs) {
  const r = gs.rival
  r.hopTaken = true
  r.score += HOP_BONUS
  gs.events.push({ t: 'rivalHop', era: gs.era })
}

// Scatter: every hornet is pushed back to an edge for a fair re-entry. One
// law, one rng stream, shared by both ships' deaths (#7476 item 8).
function scatterField(gs) {
  for (const h of gs.hornets) {
    const e = Math.floor(gs.rng() * 4)
    if (e === 0) { h.x = gs.rng() * W; h.y = 4 }
    else if (e === 1) { h.x = W - 4; h.y = gs.rng() * H }
    else if (e === 2) { h.x = gs.rng() * W; h.y = H - 4 }
    else { h.x = 4; h.y = gs.rng() * H }
    h.state = 'enter'
    h.t = 0
    h.vx = 0
    h.vy = 0
  }
}

function killPlayer(gs) {
  const p = gs.player
  p.alive = false
  p.respawnIn = RESPAWN_TICKS
  p.vx = 0
  p.vy = 0
  gs.lives--
  gs.stats.deaths++
  // Death breaks the chain — the streak is the reward for a clean run.
  gs.chain = 0
  gs.chainT = 0
  gs.events.push({ t: 'death', x: p.x, y: p.y })
  // Scatter: every hornet is pushed back to an edge for a fair re-entry.
  scatterField(gs)
  if (gs.lives <= 0) {
    gs.phase = 'over'
    gs.end = { reason: 'gameover', tick: gs.tick }
    gs.events.push({ t: 'gameover', score: gs.score })
  }
}

// The rival's death (duel only, #7476 item 8): the same scatter law, its own
// lives count. Rival lives at zero ends the duel — the player wins. The rival
// never touches the chain, the extra-life or the stats laws: those are the
// player's, and the win proof reads them.
function killRival(gs) {
  const r = gs.rival
  r.alive = false
  r.respawnIn = RESPAWN_TICKS
  r.vx = 0
  r.vy = 0
  r.lives--
  gs.events.push({ t: 'rivalDeath', x: r.x, y: r.y })
  scatterField(gs)
  if (r.lives <= 0) {
    gs.phase = 'over'
    gs.end = { reason: 'duelwon', tick: gs.tick }
    gs.events.push({ t: 'duelwon', score: gs.score })
  }
}

export function step(gs, pad = {}, rivalPad = null) {
  if (gs.end) return gs
  gs.tick++
  const era = ERAS[gs.era]
  const p = gs.player
  const r = gs.rival // duel-only (#7476 item 8); null in solo — dead code below
  // The chain window steps down even with no kills in flight (#7476 #5).
  if (gs.chainT > 0 && --gs.chainT === 0) gs.chain = 0

  // ---- the player's flight law (the era contract) ----
  if (p.respawnIn > 0) {
    p.respawnIn--
    if (p.respawnIn === 0) {
      p.alive = true
      p.x = W / 2; p.y = H / 2; p.vx = 0; p.vy = 0
      p.heading = -Math.PI / 2
      p.invuln = INVULN_TICKS
      p.fireCd = 0
    }
  } else if (p.alive) {
    const dx = (pad.right ? 1 : 0) - (pad.left ? 1 : 0)
    const dy = (pad.down ? 1 : 0) - (pad.up ? 1 : 0)
    let ax = dx, ay = dy
    if (dx !== 0 && dy !== 0) { ax *= 0.70710678; ay *= 0.70710678 }
    p.vx = (p.vx + ax * era.thrust) * era.drag
    p.vy = (p.vy + ay * era.thrust) * era.drag
    const sp = Math.hypot(p.vx, p.vy)
    if (sp > era.top) { p.vx = (p.vx / sp) * era.top; p.vy = (p.vy / sp) * era.top }
    p.x = wrap(p.x + p.vx, W)
    p.y = wrap(p.y + p.vy, H)
    if (sp > 0.12) {
      // the nose follows the velocity — heading is what the bolts inherit
      const target = Math.atan2(p.vy, p.vx)
      let d = target - p.heading
      while (d > Math.PI) d -= TAU
      while (d < -Math.PI) d += TAU
      p.heading += d * 0.25
    }
    p.fireCd--
    if (pad.a && p.fireCd <= 0) {
      const nx = Math.cos(p.heading), ny = Math.sin(p.heading)
      gs.bolts.push({
        x: wrap(p.x + nx * 9, W), y: wrap(p.y + ny * 9, H),
        vx: nx * era.boltSpeed, vy: ny * era.boltSpeed,
        life: era.boltLife, era: gs.era, owner: 'player',
      })
      p.fireCd = era.fireEvery
      gs.events.push({ t: 'shot', era: gs.era })
    }
    if (p.invuln > 0) p.invuln--
  }

  // ---- the rival's flight law (duel only, #7476 item 8) ----
  // The same era contract as the player — thrust, drag, cap, wrap, heading —
  // on its own airframe, with its own lives, score and gun. No rng draws of
  // its own: the rival is deterministic given its pad, so a duel replays from
  // seed + the two pad streams. In solo `r` is null and this never runs.
  if (r) {
    const rp = rivalPad || {}
    if (r.respawnIn > 0) {
      r.respawnIn--
      if (r.respawnIn === 0) {
        r.alive = true
        r.x = W / 2; r.y = wrap(H / 2 + 70, H); r.vx = 0; r.vy = 0
        r.heading = -Math.PI / 2
        r.invuln = INVULN_TICKS
        r.fireCd = 0
      }
    } else if (r.alive) {
      const dx = (rp.right ? 1 : 0) - (rp.left ? 1 : 0)
      const dy = (rp.down ? 1 : 0) - (rp.up ? 1 : 0)
      let ax = dx, ay = dy
      if (dx !== 0 && dy !== 0) { ax *= 0.70710678; ay *= 0.70710678 }
      r.vx = (r.vx + ax * era.thrust) * era.drag
      r.vy = (r.vy + ay * era.thrust) * era.drag
      const sp = Math.hypot(r.vx, r.vy)
      if (sp > era.top) { r.vx = (r.vx / sp) * era.top; r.vy = (r.vy / sp) * era.top }
      r.x = wrap(r.x + r.vx, W)
      r.y = wrap(r.y + r.vy, H)
      if (sp > 0.12) {
        const target = Math.atan2(r.vy, r.vx)
        let d = target - r.heading
        while (d > Math.PI) d -= TAU
        while (d < -Math.PI) d += TAU
        r.heading += d * 0.25
      }
      r.fireCd--
      if (rp.a && r.fireCd <= 0) {
        const nx = Math.cos(r.heading), ny = Math.sin(r.heading)
        gs.bolts.push({
          x: wrap(r.x + nx * 9, W), y: wrap(r.y + ny * 9, H),
          vx: nx * era.boltSpeed, vy: ny * era.boltSpeed,
          life: era.boltLife, era: gs.era, owner: 'rival',
        })
        r.fireCd = era.fireEvery
        // no 'shot' event: the duck/SFX law is the player's voice, not the
        // rival's — a duel must not stutter the player's engine bed.
      }
      if (r.invuln > 0) r.invuln--
    }
  }

  // ---- bolts: the field law applies to them too — they wrap ----
  gs.bolts = gs.bolts.filter((b) => {
    b.x = wrap(b.x + b.vx, W)
    b.y = wrap(b.y + b.vy, H)
    b.life--
    return b.life > 0
  })

  // ---- wave spawns ----
  if (gs.spawnQueue > 0) {
    gs.spawnCd--
    if (gs.spawnCd <= 0) {
      if (gs.entryLeft > 0) {
        // the formation volley: the wave's first batch, all at once (#7476 #2)
        const n = Math.min(gs.entryLeft, gs.spawnQueue)
        const edge = Math.floor(gs.rng() * 4)
        for (let i = 0; i < n; i++) gs.hornets.push(spawnScout(gs, i, n, edge))
        gs.entryLeft -= n
        gs.spawnQueue -= n
        gs.spawnCd = 40
      } else {
        gs.spawnQueue--
        gs.spawnCd = 40
        gs.hornets.push(spawnScout(gs, 0, 1, -1))
      }
    }
  }

  // ---- scouts: each kind flies its own law (#7476 #2) ----
  // hornet: enter, orbit, dive · charger: one locked straight line ·
  // saucer: a slow constant-turn arc. The era cap binds every law below.
  const leaving = []
  for (const h of gs.hornets) {
    // the break-off: a scout whose life ran out leaves the field (#7476 #1)
    if (h.life !== undefined && --h.life <= 0) { leaving.push(h); continue }
    h.t++
    // Prey law (#7476 item 8): the nearest alive ship — the player in solo.
    const prey = nearestShip(gs, h.x, h.y)
    const dx = wrapDelta(prey.x - h.x, W)
    const dy = wrapDelta(prey.y - h.y, H)
    const dist = Math.hypot(dx, dy) || 0.0001
    if (h.kind === 'charger') {
      // straight-line law: heading was locked at spawn; it never turns
    } else if (h.kind === 'saucer') {
      const a = Math.atan2(h.vy, h.vx) + h.dir * 0.022
      const sp = Math.hypot(h.vx, h.vy) || h.speed
      h.vx = Math.cos(a) * sp
      h.vy = Math.sin(a) * sp
    } else if (h.state === 'enter') {
      h.vx = (dx / dist) * h.speed
      h.vy = (dy / dist) * h.speed
      if (dist < 95) { h.state = 'orbit'; h.t = 0; h.dir = gs.rng() < 0.5 ? 1 : -1 }
    } else if (h.state === 'orbit') {
      const rad = 55
      const tx = (-dy / dist) * h.dir
      const ty = (dx / dist) * h.dir
      const err = dist - rad
      h.vx = tx * h.speed + (dx / dist) * err * 0.03
      h.vy = ty * h.speed + (dy / dist) * err * 0.03
      if (h.t > 100 + (h.id % 7) * 14) { h.state = 'dive'; h.t = 0 }
    } else {
      h.vx += (dx / dist) * era.hornetDive
      h.vy += (dy / dist) * era.hornetDive
      if (h.t > 80 || dist < 7) { h.state = 'orbit'; h.t = 0; h.dir = -h.dir; h.vx *= 0.4; h.vy *= 0.4 }
    }
    // The era's speed cap binds EVERY state — enter, orbit and dive alike:
    // nothing on the field moves faster than its altitude allows.
    const sp = Math.hypot(h.vx, h.vy)
    const cap = h.speed * 1.6
    if (sp > cap) { h.vx = (h.vx / sp) * cap; h.vy = (h.vy / sp) * cap }
    h.x = wrap(h.x + h.vx, W)
    h.y = wrap(h.y + h.vy, H)
  }
  if (leaving.length) {
    for (const h of leaving) gs.events.push({ t: 'scoutLeave', x: h.x, y: h.y })
    gs.hornets = gs.hornets.filter((h) => !leaving.includes(h))
    // a break-off can empty the field just like a kill does — the wave law
    // is the same: no scouts and no queue means the next wave forms
    if (gs.hornets.length === 0 && gs.spawnQueue === 0) clearWave(gs)
  }

  // ---- bolts vs hornets ----
  const dead = new Set()
  for (const b of gs.bolts) {
    if (b.life <= 0) continue
    for (const h of gs.hornets) {
      if (dead.has(h.id)) continue
      const dx = wrapDelta(h.x - b.x, W)
      const dy = wrapDelta(h.y - b.y, H)
      if (dx * dx + dy * dy < 49) {
        dead.add(h.id)
        b.life = 0
        if (b.owner === 'rival') {
          // The rival's kill pays its own flat price (#7476 item 8). The
          // chain is the PLAYER's streak law (#7476 #5) — a rival kill never
          // extends it, and neither ship's kills touch the other's score.
          const pay = KILL_SCORE * gs.era
          gs.rival.score += pay
          gs.events.push({ t: 'kill', x: h.x, y: h.y, era: gs.era, chain: 0, pay, rival: true })
        } else {
          // The chain: a kill inside the window stacks; the first link pays
          // base, each extra link pays CHAIN_BONUS x era on top (#7476 #5).
          gs.chain = gs.chainT > 0 ? gs.chain + 1 : 1
          gs.chainT = CHAIN_WINDOW
          const pay = KILL_SCORE * gs.era + (gs.chain - 1) * CHAIN_BONUS * gs.era
          gs.score += pay
          gs.stats.kills++
          gs.events.push({ t: 'kill', x: h.x, y: h.y, era: gs.era, chain: gs.chain, pay })
        }
        break
      }
    }
  }
  if (dead.size) {
    gs.bolts = gs.bolts.filter((b) => b.life > 0)
    gs.hornets = gs.hornets.filter((h) => !dead.has(h.id))
    if (gs.hornets.length === 0 && gs.spawnQueue === 0) clearWave(gs)
  }

  // ---- hornets vs the player ----
  const pAlive = p.alive && p.respawnIn === 0
  if (pAlive && p.invuln <= 0) {
    for (const h of gs.hornets) {
      const dx = wrapDelta(h.x - p.x, W)
      const dy = wrapDelta(h.y - p.y, H)
      if (dx * dx + dy * dy < 81) { killPlayer(gs); break }
    }
  }

  // ---- hornets vs the rival (duel only) — the same 9px law (#7476 item 8) ----
  if (r && r.alive && r.respawnIn === 0 && r.invuln <= 0) {
    for (const h of gs.hornets) {
      const dx = wrapDelta(h.x - r.x, W)
      const dy = wrapDelta(h.y - r.y, H)
      if (dx * dx + dy * dy < 81) { killRival(gs); break }
    }
  }

  // ---- the CHRONO RING: the one hop of slice 1, and the second ring (#7476) ----
  if (gs.ring) {
    gs.ring.t++
    const hopReady = (gs.era === 1 && !gs.ringSpent) || (gs.era === 2 && !gs.ring2Spent)
    if (pAlive && hopReady) {
      const dx = wrapDelta(gs.ring.x - p.x, W)
      const dy = wrapDelta(gs.ring.y - p.y, H)
      if (dx * dx + dy * dy < 169) transform(gs)
    }
    // The race (#7476 item 8): the rival can reach the ring too. Its touch
    // pays the rival the hop bonus ONCE per ring (hopTaken) and leaves the
    // ring open for the player's ladder — the rival never transforms; the
    // ladder is the player's. In solo `r` is null and this never runs.
    if (gs.ring && r && !r.hopTaken && r.alive && r.respawnIn === 0 && hopReady) {
      const dx = wrapDelta(gs.ring.x - r.x, W)
      const dy = wrapDelta(gs.ring.y - r.y, H)
      if (dx * dx + dy * dy < 169) rivalHop(gs)
    }
  }

  // ---- the extra ship: every EXTRA_LIFE_EVERY points banked (#7476 #5) ----
  // Checked once per tick after every payout of the tick has landed, so a
  // kill + wave clear on the same tick crosses at most as many thresholds as
  // the score actually spans. A tick that ends the run pays nothing more.
  while (!gs.end && gs.score >= gs.nextExtra) {
    gs.lives++
    gs.nextExtra += EXTRA_LIFE_EVERY
    gs.events.push({ t: 'extralife', lives: gs.lives })
  }

  if (gs.era >= 2 && !gs.end) gs.stats.ticksEra2++
  if (gs.era >= 3 && !gs.end) gs.stats.ticksEra3++
  return gs
}

// Where the next CHRONO RING will open (the DebugKit PROGNOSIS probe, #7476
// item 7). Mirrors clearWave's gates exactly, read-only — the check script
// pins this against the ringSpawn event itself, so the probe can never drift
// from the schedule it predicts.
export function ringSchedule(gs) {
  if (gs.ring) return { open: true, x: gs.ring.x, y: gs.ring.y }
  if (gs.era >= 3) return { open: false, era3: true } // ladder complete — the ring never returns
  if (gs.end || gs.won) return { open: false }
  if (gs.era === 1) return gs.ringSpent ? { open: false } : { open: false, pending: true }
  if (gs.era === 2) {
    if (gs.ring2Spent) return { open: false }
    return { open: false, wavesAway: Math.max(0, 4 - gs.wave) }
  }
  return { open: false } // defensive: eras beyond the ladder never promise a ring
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
  put(gs.tick); put(gs.era); put(gs.wave); put(gs.score); put(gs.lives)
  const p = gs.player
  put(p.x); put(p.y); put(p.vx); put(p.vy); put(p.heading)
  put(p.invuln); put(p.respawnIn); put(p.fireCd); put(p.alive ? 1 : 0)
  put(gs.spawnQueue); put(gs.spawnCd); put(gs.entryLeft); put(gs.hornetId)
  put(gs.ring ? gs.ring.x : -1); put(gs.ring ? gs.ring.y : -2); put(gs.ring ? gs.ring.t : -3)
  for (const b of gs.bolts) { put(b.x); put(b.y); put(b.vx); put(b.vy); put(b.life); put(b.era) }
  for (const h of gs.hornets) {
    put(h.x); put(h.y); put(h.vx); put(h.vy); put(h.t); put(h.speed)
    put(h.state === 'enter' ? 0 : h.state === 'orbit' ? 1 : h.state === 'charge' ? 3 : h.state === 'cruise' ? 4 : 2)
    put(h.kind === 'charger' ? 1 : h.kind === 'saucer' ? 2 : 0)
    put(h.dir)
    put(h.life === undefined ? -1 : h.life)
  }
  put(gs.stats.kills); put(gs.stats.deaths); put(gs.stats.transforms); put(gs.stats.ticksEra2); put(gs.stats.ticksEra3)
  put(gs.chain); put(gs.chainT); put(gs.nextExtra)
  put(gs.won ? 1 : 0); put(gs.ringSpent ? 1 : 0); put(gs.ring2Spent ? 1 : 0)
  // Duel-only (#7476 item 8): the rival rides the hash only when it exists,
  // so the solo hash — and every trace pinned to it — is unchanged.
  if (gs.rival) {
    const r = gs.rival
    put(r.x); put(r.y); put(r.vx); put(r.vy); put(r.heading)
    put(r.invuln); put(r.respawnIn); put(r.fireCd); put(r.alive ? 1 : 0)
    put(r.lives); put(r.score); put(r.hopTaken ? 1 : 0)
  }
  return h >>> 0
}