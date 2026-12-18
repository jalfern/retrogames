#!/usr/bin/env node
// ERA HOP rules gate (#7422) — Node, no browser: the sim is pure.
//
// Proves: boot · determinism (seed + pads => identical hashes) · the toroidal
// wrap on both axes for player, hornet and bolt · both era flight laws
// behaviorally (steady state, time-to-speed, decay half-life, cadence, bolt
// speed) plus the ERAS table contract · the deterministic transform schedule ·
// the win across seeds 0-4 (the bot IS the witness) · death/respawn/
// invulnerability/game-over · score exactness · hash sensitivity · bounds ·
// the engine voice law (#7476 item 4) plus the shell's wiring of it.
//
// No mutant suite (the new-game rule): can-fail is proven by hand-mutation —
// the README "Checks" section names the mutations tried and the pin they red.

import { readFileSync } from 'node:fs'
import { makeGame, step, stateHash, ringSchedule, ERAS, W, H, waveCount, hornetSpeed, scoutKind, wrap, torusDist, LIVES, KILL_SCORE, WAVE_BONUS, HOP_BONUS, CHAIN_WINDOW, CHAIN_BONUS, EXTRA_LIFE_EVERY } from '../src/games/EraHop/sim.js'
import { plan } from '../src/games/EraHop/bot.js'
import { ENGINE_LAWS, ENGINE_MAX_GAIN, DUCK_TICKS, DUCK_SCALE, speedRatio, engineVoice } from '../src/games/EraHop/engineVoice.js'

let pass = 0
let fail = 0
const ok = (cond, msg) => {
  if (cond) { pass++; console.log(`ok   ${msg}`) } else { fail++; console.log(`FAIL ${msg}`) }
}
const near = (a, b, eps) => Math.abs(a - b) <= eps

// A wandering pad script — deterministic in the tick index, never in Math.random.
const padAt = (i) => ({ right: i % 47 < 20, down: i % 61 < 15, a: i % 23 < 3 })

const quiet = (g) => { g.spawnQueue = 0; g.spawnCd = 99999; g.hornets = []; g.player.invuln = 999999 }

// ---------------------------------------------------------------- boot ----
{
  const g = makeGame({ seed: 7 })
  ok(g.tick === 0 && g.era === 1 && g.wave === 1 && g.lives === LIVES && g.score === 0, 'boot: fresh game at era 1, wave 1, full lives')
  ok(g.player.alive && g.player.x === W / 2 && g.player.y === H / 2, 'boot: player starts at the field centre, alive')
  ok(g.spawnQueue === waveCount(1) && g.hornets.length === 0, 'boot: wave 1 queues its scouts, none on the field yet')
  ok(makeGame({ seed: -5 }).seed === (-5 >>> 0), 'boot: the seed normalises to uint32')
  const g2 = makeGame({ seed: 7 })
  for (let i = 0; i < 31; i++) step(g2, {})
  ok(g2.hornets.length >= 1, 'boot: the first scout enters within 31 ticks')
}

// ------------------------------------------------------- determinism ----
{
  const run = (seed) => {
    const g = makeGame({ seed })
    const hashes = []
    for (let i = 0; i < 600; i++) { step(g, padAt(i)); if (i % 60 === 59) hashes.push(stateHash(g)) }
    return { g, hashes }
  }
  const a = run(42)
  const b = run(42)
  ok(a.hashes.every((h, i) => h === b.hashes[i]) && a.g.tick === 600, 'determinism: seed 42 + the same pads => identical hashes at every checkpoint')
  const c = run(43)
  ok(a.hashes[9] !== c.hashes[9], 'determinism: a different seed diverges (the seed is the only well of randomness)')
}

// ---------------------------------------------------- toroidal wrap ----
{
  // player, X axis: start 3px from the right seam, hold RIGHT — the field must
  // carry the craft across and out the left side, never leaving [0, W).
  const g = makeGame({ seed: 17 })
  quiet(g)
  g.player.x = W - 3
  let wrapped = false
  let prev = g.player.x
  let inBounds = true
  for (let i = 0; i < 60; i++) {
    step(g, { right: true })
    const x = g.player.x
    if (x < 0 || x >= W) inBounds = false
    if (prev > W - 20 && x < 20) wrapped = true
    prev = x
  }
  ok(inBounds && wrapped && g.player.x < W / 2, 'wrap: the player crosses the right seam and re-enters left, always in bounds')
}
{
  // player, Y axis
  const g = makeGame({ seed: 18 })
  quiet(g)
  g.player.y = H - 3
  let wrapped = false
  let prev = g.player.y
  for (let i = 0; i < 60; i++) {
    step(g, { down: true })
    const y = g.player.y
    if (prev > H - 20 && y < 20) wrapped = true
    prev = y
  }
  ok(wrapped && g.player.y < H / 2 && g.player.y >= 0 && g.player.y < H, 'wrap: the player crosses the bottom seam and re-enters top')
}
{
  // both axes at once, from the corner
  const g = makeGame({ seed: 19 })
  quiet(g)
  g.player.x = W - 2
  g.player.y = H - 2
  let wx = 0
  let wy = 0
  let px = g.player.x
  let py = g.player.y
  for (let i = 0; i < 120; i++) {
    step(g, { right: true, down: true })
    if (px > W - 20 && g.player.x < 20) wx++
    if (py > H - 20 && g.player.y < 20) wy++
    px = g.player.x
    py = g.player.y
  }
  ok(wx >= 1 && wy >= 1, 'wrap: diagonal flight wraps BOTH axes from the corner')
}
{
  // a hornet dives ACROSS the seam at a player on the far side — toroidal
  // collision must find it (the seam is not a wall for anything on the field)
  const g = makeGame({ seed: 20 })
  g.spawnQueue = 0
  g.spawnCd = 99999
  g.player.x = 8
  g.player.y = H / 2
  g.player.invuln = 0
  g.hornets = [{ id: 2, x: W - 8, y: H / 2, vx: 0, vy: 0, state: 'dive', t: 0, dir: 1, speed: 1.2 }]
  let wrapped = false
  let prev = g.hornets[0].x
  for (let i = 0; i < 60; i++) {
    step(g, {})
    if (!g.hornets.length) break
    const h = g.hornets[0]
    if (prev > W - 20 && h.x < 20) wrapped = true
    prev = h.x
  }
  ok(wrapped && g.stats.deaths === 1, 'wrap: a hornet dives across the seam and hits the player on the far side (toroidal collision)')
}
{
  // bolts wrap too — one field law for everything that flies
  const g = makeGame({ seed: 21 })
  quiet(g)
  g.player.x = W - 20
  g.player.y = 100
  g.player.heading = 0
  step(g, { a: true })
  ok(g.bolts.length === 1 && g.bolts[0].x > W - 12, 'bolt: fired from near the right seam, the bolt starts just past it (spawn wraps)')
  let wrapped = false
  let prev = g.bolts[0]?.x ?? 0
  let inBounds = true
  for (let i = 0; i < 10; i++) {
    step(g, {})
    const b = g.bolts[0]
    if (!b) break
    if (b.x < 0 || b.x >= W) inBounds = false
    if (prev > W - 20 && b.x < 20) wrapped = true
    prev = b.x
  }
  ok(wrapped && inBounds, 'wrap: the bolt crosses the seam and stays in bounds')
}

// ------------------------------------------------- the era flight laws ----
{
  // CANARY, era 1: steady state v_ss = T*D/(1-D); 90% of it at t = ln(0.1)/ln(D)
  const g = makeGame({ seed: 22 })
  quiet(g)
  const e1 = ERAS[1]
  const vss = (e1.thrust * e1.drag) / (1 - e1.drag)
  let t90 = -1
  for (let i = 0; i < 240; i++) {
    step(g, { right: true })
    if (t90 < 0 && g.player.vx >= 0.9 * vss) t90 = i + 1
  }
  ok(near(g.player.vx, vss, vss * 0.02), `law/canary: steady-state speed converges to T*D/(1-D) = ${vss.toFixed(3)}`)
  ok(t90 >= 40 && t90 <= 62, `law/canary: sluggish — 90% of steady state takes ${t90} ticks (band 40..62)`)
  ok(Math.hypot(g.player.vx, g.player.vy) <= e1.top + 1e-9, 'law/canary: the speed cap holds')
  var canaryT90 = t90
}
{
  // TERN, era 2: fast — 90% of TOP in a quarter of the biplane's patience, and
  // the cap pins it exactly (v_ss would be 10.5, the cap is 3.6).
  const g = makeGame({ seed: 23 })
  quiet(g)
  g.era = 2
  const e2 = ERAS[2]
  let t90 = -1
  for (let i = 0; i < 240; i++) {
    step(g, { right: true })
    if (t90 < 0 && g.player.vx >= 0.9 * e2.top) t90 = i + 1
  }
  ok(t90 > 5 && t90 <= 35, `law/tern: fast — 90% of top speed in ${t90} ticks (band 5..35)`)
  ok(t90 < canaryT90, 'law/order: the jet reaches its pace faster than the biplane reaches its own')
  ok(near(g.player.vx, e2.top, 1e-9), 'law/tern: the cap pins the jet at exactly top speed')
}
{
  // PHOENIX, era 3: the fastest craft — the cap pins it exactly (v_ss would be
  // ~11.6, the cap is 5.4), and it gets there fast, but the drag inversion
  // means it carries MORE inertia than the jet: a different feel, not era II
  // with bigger numbers.
  const g = makeGame({ seed: 30 })
  quiet(g)
  g.era = 3
  const e3 = ERAS[3]
  let t90 = -1
  for (let i = 0; i < 240; i++) {
    step(g, { right: true })
    if (t90 < 0 && g.player.vx >= 0.9 * e3.top) t90 = i + 1
  }
  ok(t90 > 5 && t90 <= 40, `law/phoenix: fast — 90% of top speed in ${t90} ticks (band 5..40)`)
  ok(near(g.player.vx, e3.top, 1e-9), 'law/phoenix: the cap pins the phoenix at exactly top speed')
  ok(e3.top > ERAS[2].top, 'law/order: the phoenix outflies the jet')
}
{
  // decay: release the stick — the biplane drifts to a stop (half-life ~15),
  // the jet holds its line (slick: ~46)
  const decay = (era, v0) => {
    const g = makeGame({ seed: 24 })
    quiet(g)
    g.era = era
    g.player.vx = v0
    let half = -1
    for (let i = 0; i < 90; i++) {
      step(g, {})
      if (half < 0 && g.player.vx < v0 / 2) half = i + 1
    }
    return half
  }
  const h1 = decay(1, 1.5)
  const h2 = decay(2, 3.0)
  const h3 = decay(3, 4.5)
  ok(h1 >= 12 && h1 <= 19, `law/canary: release drift — speed halves in ${h1} ticks (band 12..19)`)
  ok(h2 >= 40 && h2 <= 55, `law/tern: slick drag — speed halves in ${h2} ticks (band 40..55)`)
  ok(h2 > h1, 'law/order: the jet holds its speed longer than the biplane')
  ok(h3 >= 25 && h3 <= 40, `law/phoenix: release drift — speed halves in ${h3} ticks (band 25..40)`)
  ok(h3 < h2, 'law/order: the phoenix does NOT hold its speed like the jet — the drag inversion is real on the wire')
}
{
  // The ERAS table itself — the ordering IS the design (heavy biplane, slick
  // fast jet with the sharper weapon, then the PHOENIX: fastest and hottest,
  // but NOT slicker — the alien drive carries more inertia than the jet's).
  // Pin every clause, drag inversion included.
  const [e1, e2, e3] = [ERAS[1], ERAS[2], ERAS[3]]
  ok(e2.thrust > e1.thrust, 'eras table: the jet thrusts harder')
  ok(e2.top > e1.top, 'eras table: the jet flies faster')
  ok(e2.drag > e1.drag, 'eras table: the jet is slicker (keeps more speed per tick)')
  ok(e2.fireEvery < e1.fireEvery, 'eras table: the jet fires faster')
  ok(e2.boltSpeed > e1.boltSpeed && e2.boltLife > e1.boltLife, 'eras table: the jet bolts are faster and live longer')
  ok(e2.hornetSpeed > e1.hornetSpeed && e2.hornetDive > e1.hornetDive, 'eras table: era II hornets are faster and dive harder')
  ok(e3.thrust > e2.thrust, 'eras table: the phoenix thrusts harder than the jet')
  ok(e3.top > e2.top, 'eras table: the phoenix flies faster than the jet')
  ok(e3.drag < e2.drag, 'eras table: the phoenix is NOT slicker than the jet — more inertia, a different feel (the intentional drag inversion)')
  ok(e3.fireEvery < e2.fireEvery, 'eras table: the phoenix fires faster than the jet')
  ok(e3.boltSpeed > e2.boltSpeed && e3.boltLife > e2.boltLife, 'eras table: the phoenix bolts are faster and live longer')
  ok(e3.hornetSpeed > e2.hornetSpeed && e3.hornetDive > e2.hornetDive, 'eras table: era III hornets are faster and dive harder')
  ok(e1.craft === 'CANARY' && e2.craft === 'TERN' && e3.craft === 'PHOENIX' &&
     e1.name === 'THE CANOPY YEARS' && e2.name === 'THE MACH YEARS' && e3.name === 'THE PHOENIX YEARS',
     'eras table: the cast and the era names')
}
{
  // fire cadence: 96 ticks of held FIRE — era 1 fires at 1+16k (6 bolts),
  // era 2 at 1+7k (14 bolts), era 3 at 1+5k (20 bolts). Exact counts, all eras.
  const shots = (era) => {
    const g = makeGame({ seed: 25 })
    quiet(g)
    g.era = era
    let n = 0
    for (let i = 0; i < 96; i++) {
      step(g, { a: true })
      n += g.events.filter((e) => e.t === 'shot').length
      g.events.length = 0
    }
    return n
  }
  const s1 = shots(1)
  const s2 = shots(2)
  const s3 = shots(3)
  ok(s1 === 6, `cadence/canary: 6 bolts in 96 ticks (every ${ERAS[1].fireEvery})`)
  ok(s2 === 14, `cadence/tern: 14 bolts in 96 ticks (every ${ERAS[2].fireEvery})`)
  ok(s3 === 20, `cadence/phoenix: 20 bolts in 96 ticks (every ${ERAS[3].fireEvery})`)
  ok(s2 > s1 && s3 > s2, 'cadence: each era out-rates the weapon before it')
}
{
  // bolt life: a bolt expires and is removed
  const g = makeGame({ seed: 26 })
  quiet(g)
  step(g, { a: true })
  for (let i = 0; i < 50; i++) step(g, {})
  ok(g.bolts.length === 1, 'bolt: still in flight at half life')
  for (let i = 0; i < 45; i++) step(g, {})
  ok(g.bolts.length === 0, 'bolt: expires at boltLife and is removed')
}

// ------------------------------------------- the transform schedule ----
{
  // The ring schedule is deterministic per seed: run the bot twice on seed 3
  // and the ring opens at the same tick, at the same place, and the hop lands
  // at the same tick.
  const run = (seed) => {
    const g = makeGame({ seed })
    let ringTick = -1
    let ringAt = null
    let transformTick = -1
    for (let i = 0; i < 3600 && !g.end; i++) {
      step(g, plan(g))
      for (const e of g.events) {
        if (e.t === 'ringSpawn' && ringTick < 0) { ringTick = g.tick; ringAt = { x: e.x, y: e.y } }
        if (e.t === 'transform') transformTick = g.tick
      }
      g.events.length = 0
      if (transformTick > 0) break
    }
    return { ringTick, ringAt, transformTick, won: g.won, era: g.era, deaths: g.stats.deaths, kills: g.stats.kills, score: g.score }
  }
  const a = run(3)
  const b = run(3)
  ok(a.ringTick === b.ringTick && a.ringAt.x === b.ringAt.x && a.ringAt.y === b.ringAt.y && a.transformTick === b.transformTick,
    `transform: seed 3 is scripted by the seed alone — ring at tick ${a.ringTick} (${a.ringAt.x.toFixed(1)},${a.ringAt.y.toFixed(1)}), hop at tick ${a.transformTick}, twice identical`)
  ok(a.ringTick > 0 && a.transformTick > a.ringTick, 'transform: the ring opens before the hop lands')
  const c = run(4)
  ok(c.ringAt.x !== a.ringAt.x || c.ringAt.y !== a.ringAt.y, 'transform: a different seed opens the ring somewhere else')
  ok(torusDist(a.ringAt.x, a.ringAt.y, W / 2, H / 2) > 0 && a.ringTick > 60, 'transform: the ring does not sit on the start position')
}

// ------------------------------------------------ the win, seeds 0-4 ----
{
  // The bot IS the win proof: every seed clears wave one, takes both rings,
  // and lives in era III — with at most two deaths per seed.
  let allWon = true
  let allClean = true
  const lines = []
  for (let seed = 0; seed <= 4; seed++) {
    const g = makeGame({ seed })
    let tickAtWon = -1
    let deathsAtHop = -1
    let inBounds = true
    let capHeld = true
    for (let i = 0; i < 5400 && !g.end; i++) {
      step(g, plan(g))
      if (g.won && tickAtWon < 0) { tickAtWon = g.tick; deathsAtHop = g.stats.deaths }
      if (i % 15 === 0) {
        for (const o of [g.player, ...g.hornets, ...g.bolts]) {
          if (o.x < 0 || o.x >= W || o.y < 0 || o.y >= H) inBounds = false
        }
        for (const h of g.hornets) {
          if (Math.hypot(h.vx, h.vy) > h.speed * 1.6 + 1e-6) capHeld = false
        }
      }
      g.events.length = 0
    }
    // The win is the arc: wave one cleared, both rings taken, era III (the
    // PHOENIX) reached with a clean-ish run to the hop (<=2 deaths) and 2
    // seconds lived in the new era. Era III escalation is allowed to
    // eventually overwhelm the bot — that is the game; the proof ends at
    // surviving the second hop.
    const won = g.won && g.era === 3 && g.stats.transforms === 2 && g.stats.ticksEra3 >= 120
    const clean = deathsAtHop >= 0 && deathsAtHop <= 2
    if (!won) allWon = false
    if (!clean) allClean = false
    if (!inBounds || !capHeld) allClean = false
    lines.push(`seed ${seed}: won=${won} hop@${tickAtWon} deaths@hop=${deathsAtHop} deaths=${g.stats.deaths} kills=${g.stats.kills} score=${g.score}`)
  }
  ok(allWon, `win: the bot reaches era III on seeds 0-4 — ${lines.join(' | ')}`)
  ok(allClean, 'win: a clean run to the hop (<=2 deaths), bounds and dive caps hold throughout')
}

// ---------------------------------------------------- wave escalation ----
{
  ok(waveCount(1) === 2 && waveCount(2) === 3 && waveCount(3) === 4 && waveCount(5) === 6 && waveCount(9) === 6,
    'waves: the count climbs 2,3,4,... capped at 6')
  ok(hornetSpeed(1, 1) === 0.9 && near(hornetSpeed(3, 1), 1.02, 1e-9) && hornetSpeed(1, 2) === 1.25 && hornetSpeed(20, 1) === 1.7,
    'waves: scouts are faster per wave and per era, capped at 1.7')
}

// ------------------------- the second ring, the era-III hop (#7476 #1) ----
{
  // The second CHRONO RING reopens once era II is held AND a wave clear brings
  // the wave to 4 — not before. Both directions, on the scripted-kill fixture.
  const ringFixture = (wave) => {
    const g = makeGame({ seed: 40 })
    quiet(g)
    g.era = 2
    g.ringSpent = true
    g.ring2Spent = false
    g.ring = null
    g.spawnQueue = 0
    g.spawnCd = 99999
    g.hornets = []
    g.wave = wave
    g.player.x = 100
    g.player.y = 100
    g.player.heading = 0
    g.player.vx = 0
    g.player.vy = 0
    g.player.invuln = 999999
    g.hornets.push({ id: 50, x: 155, y: 100, vx: 0, vy: 0, state: 'orbit', t: 0, dir: 1, speed: 0 })
    step(g, { a: true })
    for (let i = 0; i < 13; i++) step(g, {})
    return g
  }
  const early = ringFixture(2)
  ok(early.wave === 3 && early.ring === null, 'ring2: a wave clear below wave 4 leaves the second ring shut')
  const late = ringFixture(3)
  ok(late.wave === 4 && late.ring !== null, 'ring2: era II + wave 4 cleared — the CHRONO RING reopens')

  // The era-2 -> 3 hop: flown through, it pays the hop bonus, locks the second
  // ring, sets `won` (era III IS the win) and fires the transform.
  const scoreBefore = late.score
  late.player.x = late.ring.x
  late.player.y = late.ring.y
  step(late, {})
  ok(late.era === 3 && late.won && late.ring2Spent && late.ring === null && late.stats.transforms === 1,
    'hop2: the second ring transforms into era III — won, ring2 spent (transforms 1 from this era-II fixture; the full-run proof pins 2)')
  ok(late.score === scoreBefore + HOP_BONUS, `hop2: the second hop pays ${HOP_BONUS}`)
  ok(late.events.some((e) => e.t === 'transform' && e.era === 3), 'hop2: the transform event carries era 3')
}

// --------------------- PROGNOSIS: the probe vs the real ring (#7476 item 7) ----
{
  // The DebugKit PROGNOSIS button reads the ring schedule off the sim, and the
  // law it states is clearWave's — so the pin is behavioral, not table-order:
  // whatever ringSchedule predicts BEFORE a wave clear is what the ringSpawn
  // event delivers AFTER. A probe that drifts from the schedule fails here.
  const schedFixture = (era, wave) => {
    const g = makeGame({ seed: 44 })
    quiet(g)
    g.era = era
    g.ringSpent = era >= 2
    g.ring2Spent = false
    g.ring = null
    g.wave = wave
    g.player.x = 100
    g.player.y = 100
    g.player.heading = 0
    g.player.vx = 0
    g.player.vy = 0
    g.player.invuln = 999999
    return g
  }
  // One scripted wave clear: a stationary scout, one bolt, run until it dies
  // (the field emptying is what clears the wave — the spawnQueue clearWave
  // re-fills is zeroed first, the same trick quiet() uses).
  const killWave = (g) => {
    g.spawnQueue = 0
    g.entryLeft = 0
    g.spawnCd = 99999
    g.hornets.push({ id: g.hornetId++, kind: 'hornet', x: 155, y: 100, vx: 0, vy: 0, state: 'orbit', t: 0, dir: 1, speed: 0 })
    step(g, { a: true })
    for (let i = 0; i < 40 && g.hornets.length > 0; i++) step(g, {})
  }

  // Era I: the probe reads pending while the ring is shut, and the very next
  // clear opens it — at the coordinates the probe then reports.
  const g1 = schedFixture(1, 1)
  const pre1 = ringSchedule(g1)
  ok(pre1.open === false && pre1.pending === true, 'prognosis: era I pre-ring reads pending')
  killWave(g1)
  const ev1 = g1.events.find((e) => e.t === 'ringSpawn')
  ok(!!ev1 && g1.ring !== null, 'prognosis: the era-I wave clear opens the ring')
  const post1 = ringSchedule(g1)
  ok(post1.open && post1.x === ev1.x && post1.y === ev1.y,
    'prognosis: once open, the probe reports the ring at the event\'s own coordinates')
  ok(ringSchedule(g1).open === true, 'prognosis: the reading follows the ring, no stale pending')

  // Era II: the countdown is real — wave 2 counts two clears, one clear takes
  // it to one, the next opens the ring at wave 4. Not before.
  const g2 = schedFixture(2, 2)
  ok(ringSchedule(g2).wavesAway === 2, 'prognosis: era II at wave 2 counts two clears to the ring')
  killWave(g2)
  ok(g2.wave === 3 && g2.ring === null && ringSchedule(g2).wavesAway === 1,
    'prognosis: one clear down, one to go — the ring stays shut')
  killWave(g2)
  ok(g2.wave === 4 && g2.ring !== null && ringSchedule(g2).open === true,
    'prognosis: the countdown lands — the ring opens at wave 4')

  // Era III: the ladder is complete; the probe says so and no ring returns.
  const g3 = schedFixture(3, 5)
  g3.won = true
  const s3 = ringSchedule(g3)
  ok(s3.open === false && s3.era3 === true, 'prognosis: era III reads complete — no ring returns')

  // A finished run never gets a promise.
  const g4 = schedFixture(1, 1)
  g4.end = true
  const s4 = ringSchedule(g4)
  ok(s4.open === false && !s4.pending, 'prognosis: a finished run reads shut, not pending')
}

// ------------------------------------------- scout expiry (#7476 #1) ----
{
  // The torus has no edges: without a break-off a surviving charger or saucer
  // could hold a wave open forever — the seed-0 stalemate. Every scout now
  // carries a life (derived from its id, never from the rng stream) and leaves
  // the field when it runs out; an empty field clears the wave just like a
  // kill does. The win proof above (all five seeds reach era III) is the
  // behavioral proof the stall is gone.
  const g = makeGame({ seed: 42 })
  quiet(g)
  g.era = 2
  g.wave = 2
  g.spawnQueue = 0
  g.spawnCd = 99999
  g.hornets = []
  g.player.invuln = 999999
  g.hornets.push({ id: 70, kind: 'hornet', x: 300, y: 200, vx: 0, vy: 0, state: 'orbit', t: 0, dir: 1, speed: 0, life: 3 })
  step(g, {})
  step(g, {})
  ok(g.hornets.length === 1 && !g.events.some((e) => e.t === 'scoutLeave'), 'scout: alive while its life remains')
  step(g, {})
  ok(g.hornets.length === 0 && g.events.some((e) => e.t === 'scoutLeave'), 'scout: the break-off — a scout whose life ran out leaves the field')
  ok(g.wave === 3, 'scout: the break-off empties the field, so the wave law is the same as a kill — the next wave forms')

  // life === undefined means no expiry: the fixture hornets of the older pins
  // (no life field) stay immortal, and the spawn path never draws rng for life.
  const gu = makeGame({ seed: 43 })
  quiet(gu)
  gu.spawnQueue = 0
  gu.spawnCd = 99999
  gu.hornets = []
  gu.player.invuln = 999999
  gu.hornets.push({ id: 71, kind: 'hornet', x: 300, y: 200, vx: 0, vy: 0, state: 'orbit', t: 0, dir: 1, speed: 0 })
  for (let i = 0; i < 10; i++) step(gu, {})
  ok(gu.hornets.length === 1, 'scout: no life field means no expiry — fixture hornets stay immortal')
}

// --------------------------------------------- the scout roster + entry ----
{
  // The roster thresholds (#7476 #2): waves 1-2 pure HORNET, CHARGER joins
  // at 3, SAUCER at 5 — and the roll decides, so every band is reachable.
  ok(scoutKind(1, 0.99) === 'hornet' && scoutKind(2, 0.0) === 'hornet',
    'roster: waves 1-2 fly pure HORNET whatever the roll (the win-proof arc is untouched)')
  ok(scoutKind(3, 0.4) === 'hornet' && scoutKind(3, 0.5) === 'charger' && scoutKind(4, 0.9) === 'charger',
    'roster: from wave 3 the CHARGER joins the mix')
  ok(scoutKind(5, 0.7) === 'charger' && scoutKind(5, 0.75) === 'saucer' && scoutKind(9, 0.99) === 'saucer',
    'roster: from wave 5 the SAUCER joins the mix')

  // Charger law, observed: one locked straight line. Launched at the player's
  // spot, it never turns, never orbits, never dives — and the player moving
  // away does not bend its heading by a radian.
  const gc = makeGame({ seed: 5 })
  gc.spawnQueue = 0; gc.spawnCd = 99999; gc.hornets = []
  gc.player.invuln = 999999
  gc.hornets.push({ id: 90, kind: 'charger', x: 40, y: 40, vx: 1.2, vy: 0, state: 'charge', t: 0, dir: 1, speed: 1.2 })
  const c0 = { ...gc.hornets[0] }
  let straight = true
  let capped = true
  for (let i = 0; i < 240; i++) {
    // fly the player away — a homing scout would bend toward it
    gc.player.x = wrap(gc.player.x + 1.5, W)
    gc.player.y = wrap(gc.player.y - 1.1, H)
    step(gc, {})
    const h = gc.hornets[0]
    if (!h) break
    const sp = Math.hypot(h.vx, h.vy)
    if (sp > c0.speed * 1.6 + 1e-9) capped = false
    // heading preserved: (vx,vy) stays parallel to the launch bearing
    const cross = c0.vy * h.vx - c0.vx * h.vy
    if (Math.abs(cross) > 1e-9 * sp * c0.speed + 1e-12) straight = false
  }
  ok(straight, 'charger law: the heading never bends — one straight line, even as the player flees')
  ok(capped, 'charger law: the era cap binds the straight line too')

  // Saucer law, observed: a constant-turn arc at constant speed. The heading
  // advances by the same step every tick whichever way the player sits.
  const gs5 = makeGame({ seed: 5 })
  gs5.spawnQueue = 0; gs5.spawnCd = 99999; gs5.hornets = []
  gs5.player.invuln = 999999
  gs5.hornets.push({ id: 91, kind: 'saucer', x: 100, y: 100, vx: 0.85, vy: 0, state: 'cruise', t: 0, dir: 1, speed: 0.85 })
  let arcs = true
  let prevA = 0
  let first = true
  let dA = 0
  for (let i = 0; i < 240; i++) {
    gs5.player.x = wrap(gs5.player.x - 1.3, W)
    step(gs5, {})
    const h = gs5.hornets[0]
    if (!h) break
    const a = Math.atan2(h.vy, h.vx)
    if (Math.abs(Math.hypot(h.vx, h.vy) - 0.85) > 1e-9) arcs = false
    if (!first) {
      let da = a - prevA
      while (da > Math.PI) da -= 2 * Math.PI
      while (da < -Math.PI) da += 2 * Math.PI
      if (i === 1) dA = da
      else if (Math.abs(da - dA) > 1e-9) arcs = false
    }
    prevA = a
    first = false
  }
  ok(arcs && near(Math.abs(dA), 0.022, 1e-9), 'saucer law: a constant turn rate — the same arc step every tick, player position irrelevant')

  // Formation entry, observed: waves 1-2 trickle in solo; wave 3 opens with a
  // volley — the first batch lands on ONE tick, spread along the entry edge.
  const gf = makeGame({ seed: 11 })
  gf.player.invuln = 999999
  const clearWaveNow = (g) => {
    // the scripted kill: last scout of the wave, field and queue emptied
    g.spawnQueue = 0
    g.spawnCd = 99999
    g.hornets = [{ id: 80 + g.wave, kind: 'hornet', x: wrap(g.player.x + 20, W), y: g.player.y, vx: 0, vy: 0, state: 'orbit', t: 0, dir: 1, speed: 0 }]
    g.player.invuln = 999999
    g.player.fireCd = 0
    g.player.heading = 0
    step(g, { a: true }) // fire
    for (let i = 0; i < 20 && g.hornets.length; i++) step(g, {})
  }
  clearWaveNow(gf) // wave 1 -> 2
  ok(gf.wave === 2 && gf.entryLeft === 0, 'entry: wave 2 queues solo scouts — no volley owed')
  clearWaveNow(gf) // wave 2 -> 3
  ok(gf.wave === 3 && gf.entryLeft === Math.min(waveCount(3), 3), 'entry: wave 3 owes a three-scout volley')
  gf.spawnCd = 1
  const before = gf.hornets.length
  step(gf, {})
  const landed = gf.hornets.length - before
  ok(landed === 3 && gf.entryLeft === 0 && gf.spawnQueue === waveCount(3) - 3,
    'entry: the volley lands as ONE batch — three scouts on a single tick, the rest trickle')
  {
    // the batch is a formation, not a clump: spread along the entry edge
    const v = gf.hornets.slice(-3)
    let maxSpread = 0
    for (let i = 0; i < v.length; i++) {
      for (let j = i + 1; j < v.length; j++) {
        const dx = Math.min(Math.abs(v[i].x - v[j].x), W - Math.abs(v[i].x - v[j].x))
        const dy = Math.min(Math.abs(v[i].y - v[j].y), H - Math.abs(v[i].y - v[j].y))
        maxSpread = Math.max(maxSpread, Math.hypot(dx, dy))
      }
    }
    ok(maxSpread >= 30, 'entry: the volley is spread along the edge (a V, not a clump)')
  }
}

// --------------------------------------------------- score exactness ----
{
  // Scripted: one stationary hornet 55px ahead (orbit radius, speed 0 — it
  // holds station), a clean kill, the wave clear, the ring, the hop.
  const g = makeGame({ seed: 27 })
  g.spawnQueue = 0
  g.spawnCd = 99999
  g.hornets = []
  g.player.x = 100
  g.player.y = 100
  g.player.heading = 0
  g.player.vx = 0
  g.player.vy = 0
  g.player.invuln = 999999
  g.hornets.push({ id: 99, x: 155, y: 100, vx: 0, vy: 0, state: 'orbit', t: 0, dir: 1, speed: 0 })
  step(g, { a: true })
  ok(g.score === 0 && g.bolts.length === 1, 'score: the bolt is away, nothing paid yet')
  for (let i = 0; i < 13; i++) step(g, {})
  // It was the LAST scout of wave 1, so the kill (100 x era) and the wave
  // clear (250) land on the same tick — and the ring opens with them.
  ok(g.stats.kills === 1 && g.score === KILL_SCORE + WAVE_BONUS, `score: the kill pays ${KILL_SCORE} x era and the wave clear pays ${WAVE_BONUS} (same tick — last scout of the wave)`)
  ok(g.wave === 2 && g.ring !== null, 'score: wave 2 is queued and the CHRONO RING opens')
  ok(g.spawnQueue === waveCount(2), 'score: wave 2 queues its (larger) scout count')
  g.player.x = g.ring.x
  g.player.y = g.ring.y
  step(g, {})
  ok(g.era === 2 && !g.won && g.ringSpent && g.ring === null && g.score === KILL_SCORE + WAVE_BONUS + HOP_BONUS, `score: the hop pays ${HOP_BONUS} — era II, ring spent, not yet won (era III is the win)`)
  ok(g.events.some((e) => e.t === 'transform'), 'score: the hop fires the transform event')
}

// ------------------------------------------------- the juice table (#7476 #5) ----
{
  // The laws as numbers: the window, the link bonus, the extra-ship threshold.
  ok(CHAIN_WINDOW === 90 && CHAIN_BONUS === 50 && EXTRA_LIFE_EVERY === 20000,
    'juice: the laws are 90-tick window, 50-per-link, extra ship every 20000')
}
{
  // Chain: two kills inside the window stack the bonus. The target sits at
  // the orbit radius (err 0 — it holds station); the second target drifts
  // down the bolt line from farther out; a third hornet parked above the
  // player (also err 0, off the bolt line) holds the wave open so no wave
  // clear pollutes the score.
  const g = makeGame({ seed: 29 })
  g.spawnQueue = 0
  g.spawnCd = 99999
  g.hornets = []
  g.player.x = 100
  g.player.y = 100
  g.player.heading = 0
  g.player.vx = 0
  g.player.vy = 0
  g.player.invuln = 999999
  const station = (id, x, y) => ({ id, x, y, vx: 0, vy: 0, state: 'orbit', t: 0, dir: 1, speed: 0 })
  g.hornets.push(station(91, 155, 100)) // target one, 55px ahead — holds station
  g.hornets.push(station(92, 210, 100)) // target two, on the bolt line — drifts in
  g.hornets.push(station(90, 100, 45))  // the wave-holder, above the player, off the line
  step(g, { a: true })
  for (let i = 0; i < 13; i++) step(g, {})
  ok(g.stats.kills === 1 && g.chain === 1 && g.score === KILL_SCORE,
    `chain: link 1 pays the base ${KILL_SCORE} x era — no bonus on the first link`)
  let guard = 0
  while (g.stats.kills < 2 && guard++ < 200) step(g, { a: true })
  ok(g.stats.kills === 2, 'chain: the second bolt lands inside the window')
  ok(g.chain === 2 && g.score === 2 * KILL_SCORE + CHAIN_BONUS,
    `chain: link 2 pays base + ${CHAIN_BONUS} x era on top`)
  const k2 = g.events.filter((e) => e.t === 'kill').pop()
  ok(k2 && k2.chain === 2 && k2.pay === KILL_SCORE + CHAIN_BONUS,
    'chain: the kill event carries the link count and the payout')
  ok(g.wave === 1, 'chain: the wave-holder kept the wave open — no clear mixed in')
}
{
  // Decay: the window steps down with no kills in flight; expiry zeroes it.
  const g = makeGame({ seed: 30 })
  g.spawnQueue = 0
  g.spawnCd = 99999
  g.hornets = []
  g.player.invuln = 999999
  g.chain = 2
  g.chainT = 3
  for (let i = 0; i < 3; i++) step(g, {})
  ok(g.chain === 0 && g.chainT === 0, 'chain: the window expires with no kill and zeroes the streak')
}
{
  // Death breaks the chain — the streak is the reward for a clean run.
  const g = makeGame({ seed: 31 })
  g.spawnQueue = 0
  g.spawnCd = 99999
  g.hornets = [{ id: 1, x: W / 2, y: H / 2, vx: 0, vy: 0, state: 'orbit', t: 0, dir: 1, speed: 0 }]
  g.player.invuln = 0
  g.chain = 2
  g.chainT = 50
  step(g, {})
  ok(g.stats.deaths === 1 && g.chain === 0 && g.chainT === 0, 'chain: death breaks the streak')
}
{
  // Extra ship: the kill that crosses the threshold banks one, and the
  // threshold steps up by one more every time.
  const g = makeGame({ seed: 32 })
  g.spawnQueue = 0
  g.spawnCd = 99999
  g.hornets = []
  g.player.x = 100
  g.player.y = 100
  g.player.heading = 0
  g.player.vx = 0
  g.player.vy = 0
  g.player.invuln = 999999
  g.score = EXTRA_LIFE_EVERY - KILL_SCORE
  g.hornets.push({ id: 93, x: 155, y: 100, vx: 0, vy: 0, state: 'orbit', t: 0, dir: 1, speed: 0 })
  step(g, { a: true })
  for (let i = 0; i < 13; i++) step(g, {})
  ok(g.lives === LIVES + 1, `extra: the kill that crosses ${EXTRA_LIFE_EVERY} banks a ship`)
  ok(g.nextExtra === 2 * EXTRA_LIFE_EVERY, 'extra: the threshold steps up by one more every time')
  ok(g.events.some((e) => e.t === 'extralife'), 'extra: the extralife event fires')
}

// --------------------------------------- death, respawn, game over ----
{
  const g = makeGame({ seed: 28 })
  g.spawnQueue = 0
  g.spawnCd = 99999
  g.hornets = [{ id: 1, x: W / 2, y: H / 2, vx: 0, vy: 0, state: 'orbit', t: 0, dir: 1, speed: 0 }]
  g.player.invuln = 0
  step(g, {})
  ok(g.lives === LIVES - 1 && g.stats.deaths === 1 && !g.player.alive && g.player.respawnIn > 0, 'death: a hornet touch costs a life and starts the respawn')
  const h = g.hornets[0]
  ok(h.x < 6 || h.x > W - 6 || h.y < 6 || h.y > H - 6, 'death: the scatter pushes every hornet back to an edge')
  for (let i = 0; i < 60; i++) step(g, {})
  ok(g.player.alive && g.player.invuln > 0 && g.player.x === W / 2, 'respawn: the craft returns at the centre under invulnerability')
  g.hornets[0].x = g.player.x
  g.hornets[0].y = g.player.y
  step(g, {})
  ok(g.lives === LIVES - 1, 'invulnerability: a touch during invuln costs nothing')
  // burn the last life
  g.player.invuln = 0
  g.hornets[0].x = g.player.x
  g.hornets[0].y = g.player.y
  g.lives = 1
  step(g, {})
  ok(g.lives === 0 && g.phase === 'over' && g.end?.reason === 'gameover', 'game over: the last life ends the run')
  const frozen = stateHash(g)
  for (let i = 0; i < 10; i++) step(g, { right: true, a: true })
  ok(stateHash(g) === frozen, 'game over: the sim is frozen — the hash does not move')
}

// --------------------------------------------------- hash sensitivity ----
{
  const a = makeGame({ seed: 31 })
  const b = makeGame({ seed: 31 })
  for (let i = 0; i < 30; i++) { step(a, padAt(i)); step(b, padAt(i)) }
  ok(stateHash(a) === stateHash(b), 'hash: identical runs hash identical')
  b.score += 1
  ok(stateHash(a) !== stateHash(b), 'hash: one point of score moves the hash')
  b.score -= 1
  // Snap both to the 1/1000 grid first — the hash IS the grid, so jitter below
  // one quantum must not move it, and one quantum must.
  const gx = Math.round(a.player.x * 1000) / 1000
  a.player.x = gx
  b.player.x = gx
  ok(stateHash(a) === stateHash(b), 'hash: grid-snapped identical states hash identical')
  b.player.x = gx + 0.0004
  ok(stateHash(a) === stateHash(b), 'hash: sub-quantum jitter (0.0004) does NOT move it — the hash is 1/1000 integers')
  b.player.x = gx + 0.002
  ok(stateHash(a) !== stateHash(b), 'hash: two quanta of position move it')
}

// ------------------------------------------------------- bot contract ----
{
  const g = makeGame({ seed: 33 })
  for (let i = 0; i < 200; i++) step(g, plan(g))
  const pad = plan(g)
  const keys = Object.keys(pad).sort().join(',')
  ok(keys === 'a,down,left,right,up' && Object.values(pad).every((v) => typeof v === 'boolean'),
    'bot: the pad is exactly the digital 8-way + FIRE contract — no analog fields')
}

// ------------------------------------------------ determinism of source ----
{
  const sim = readFileSync(new URL('../src/games/EraHop/sim.js', import.meta.url), 'utf8')
  const bot = readFileSync(new URL('../src/games/EraHop/bot.js', import.meta.url), 'utf8')
  ok(!/Math\.random\s*\(/.test(sim) && !/Math\.random\s*\(/.test(bot), 'source: neither the sim nor the bot CALLS Math.random (the determinism law)')
}

// ------------------------------------------------- engine voice (item 4) ----
// The recipe behind the loop engine (#7476 item 4): pure numbers, pinned here
// so a louder or non-finite recipe fails at the gate, not at the speaker.
{
  ok(ENGINE_LAWS[1] && ENGINE_LAWS[2] && ENGINE_LAWS[3] && !ENGINE_LAWS[0],
    'engine: all three eras own a law, slot 0 unused')
  const a = ENGINE_LAWS[1]
  const b = ENGINE_LAWS[2]
  const c = ENGINE_LAWS[3]
  ok(a.f0 < b.f0 && a.cut0 < b.cut0 && a.wobbleHz < b.wobbleHz,
    'engine: the jet rides higher, brighter and faster-churning than the prop')
  ok(c.f0 > b.f0 && c.cut0 > b.cut0 && c.wobbleHz > b.wobbleHz,
    'engine: the phoenix burns above the jet — era III is audible, not just painted')

  // the ratio axis — the one thing the whole voice rides
  ok(speedRatio(0, 0, 100) === 0, 'engine: ratio is 0 at rest')
  ok(speedRatio(100, 0, 100) === 1, 'engine: ratio is 1 at the era cap')
  ok(speedRatio(300, 400, 100) === 1, 'engine: ratio clamps above the cap')
  ok(speedRatio(5, 5, 0) === 0 && speedRatio(5, 5, -1) === 0, 'engine: a zero/negative cap never divides')

  // finite sweep — a non-finite AudioParam setter throws and can kill the
  // caller's frame loop (the #3300 lesson), so every field must stay finite
  // across the whole input space, inside the gain ceiling.
  let finite = true
  for (const law of [a, b, c]) {
    for (let r = 0; r <= 1.0001; r += 0.05) {
      for (let t = 0; t < 3; t += 0.07) {
        for (const duck of [0, DUCK_TICKS]) {
          const v = engineVoice(law, t, r, duck)
          if (![v.freq, v.cut, v.gain, v.cents].every(Number.isFinite)) finite = false
          if (v.gain < 0 || v.gain > ENGINE_MAX_GAIN) finite = false
        }
      }
    }
  }
  ok(finite, 'engine: every voice is finite and inside the gain ceiling')

  // cruise rides above idle on all three load axes
  const v0 = engineVoice(a, 0.3, 0, 0)
  const v1 = engineVoice(a, 0.3, 1, 0)
  ok(v1.freq > v0.freq && v1.cut > v0.cut && v1.gain > v0.gain,
    'engine: cruise is higher, brighter and louder than idle')

  // the duck — gain only; pitch and filter keep riding speed
  const vd = engineVoice(a, 0.3, 0.5, DUCK_TICKS)
  const vn = engineVoice(a, 0.3, 0.5, 0)
  ok(near(vd.gain, vn.gain * DUCK_SCALE, 1e-9) && vd.gain < vn.gain,
    'engine: a shot ducks the voice by exactly DUCK_SCALE')
  ok(near(vd.freq, vn.freq, 1e-9) && near(vd.cut, vn.cut, 1e-9),
    'engine: the duck touches gain only')

  // the blade-pass wobble never exceeds the law's amplitude
  let wob = true
  for (const law of [a, b, c]) {
    for (let t = 0; t < 2; t += 0.013) {
      if (Math.abs(engineVoice(law, t, 0.7, 0).cents) > law.wobble + 1e-9) wob = false
    }
  }
  ok(wob, 'engine: the wobble stays inside the law')

  // the transform is audible: era II steps the pitch up at equal speed, and
  // era III steps it up again
  ok(engineVoice(b, 0.3, 0.5, 0).freq > engineVoice(a, 0.3, 0.5, 0).freq,
    'engine: the hop steps the pitch up — era II is audible, not just painted')
  ok(engineVoice(c, 0.3, 0.5, 0).freq > engineVoice(b, 0.3, 0.5, 0).freq,
    'engine: era III steps the pitch up again')
}

// ------------------------------------------- the duel (#7476 item 8) ----
// The rival is purely additive: solo keeps its byte-identical stream, and a
// duel replays from the seed + the two pad streams. Every pin below is
// behavioral — the rival's flight, gun, kills, ring race and death laws —
// never a table order.
{
  // solo: no rival, and a stray rivalPad changes nothing
  const solo = makeGame({ seed: 12 })
  ok(solo.rival === null, 'duel: solo has no rival — one ship flies alone')
  const s1 = makeGame({ seed: 12 })
  const s2 = makeGame({ seed: 12 })
  for (let i = 0; i < 120; i++) { step(s1, padAt(i)); step(s2, padAt(i), { right: true, a: true }) }
  ok(stateHash(s1) === stateHash(s2),
    'duel: solo ignores a stray rivalPad — the solo stream is byte-identical (win proof, attract demo, soak)')

  // duel boots with a rival airframe of its own
  const d = makeGame({ seed: 12, duel: true })
  ok(d.rival && d.rival.alive && d.rival.lives === LIVES && d.rival.score === 0 && d.rival.hopTaken === false,
    'duel: the rival boots alive with its own lives, score and ring toll')

  // determinism: seed + BOTH pad streams replay exactly (the rival draws no
  // rng of its own — the duel is a function of seed, player pad, rival pad)
  const duelRun = (seed) => {
    const g = makeGame({ seed, duel: true })
    const hashes = []
    for (let i = 0; i < 600; i++) { step(g, padAt(i), plan(g, g.rival)); if (i % 60 === 59) hashes.push(stateHash(g)) }
    return hashes
  }
  const ha = duelRun(31)
  const hb = duelRun(31)
  ok(ha.every((h, i) => h === hb[i]),
    'duel: seed + the two pad streams => identical hashes at every checkpoint')

  // the rival's gun: owner 'rival' bolts, and never a 'shot' event — the duck
  // and SFX law is the player's voice, not the rival's
  {
    const g = makeGame({ seed: 5, duel: true })
    quiet(g)
    for (let i = 0; i < 30; i++) step(g, {}, { a: true })
    const rivalBolt = g.bolts.some((b) => b.owner === 'rival')
    const shotEvent = g.events.some((e) => e.t === 'shot')
    ok(rivalBolt && !shotEvent,
      'duel: the rival fires owner:"rival" bolts and never stutters the player\'s shot event')
  }

  // the rival's kill pays the rival — the player's score and chain untouched
  {
    const g = makeGame({ seed: 6, duel: true })
    quiet(g)
    g.hornets.push({ id: 900, kind: 'hornet', x: 100, y: 100, vx: 0, vy: 0, state: 'enter', t: 0, dir: 1, speed: 0.9 })
    // a second hornet stays alive far off — a killed last hornet would clear
    // the wave and pay the PLAYER the WAVE_BONUS, poisoning this very pin
    g.hornets.push({ id: 901, kind: 'hornet', x: 300, y: 20, vx: 0, vy: 0, state: 'enter', t: 0, dir: 1, speed: 0.9 })
    g.bolts.push({ x: 96, y: 100, vx: 4, vy: 0, life: 60, era: 1, owner: 'rival' })
    const scoreBefore = g.score
    const chainBefore = g.chain
    step(g, {})
    ok(g.rival.score === KILL_SCORE && g.score === scoreBefore && g.chain === chainBefore,
      'duel: a rival kill pays the rival\'s own price — the player\'s score and chain never move')
    ok(g.events.some((e) => e.t === 'kill' && e.rival === true),
      'duel: the rival\'s kill is tagged rival:true — the chain event stays the player\'s')
  }

  // the ring race: the rival's touch pays once, the ring stays the player's
  {
    const g = makeGame({ seed: 7, duel: true })
    quiet(g)
    g.ring = { x: 200, y: 100, t: 0 }
    g.rival.x = 200; g.rival.y = 100; g.rival.invuln = 0
    g.player.x = 20; g.player.y = 20
    step(g, {})
    ok(g.rival.hopTaken && g.rival.score === HOP_BONUS && g.ring && g.era === 1 && g.stats.transforms === 0,
      'duel: the rival\'s ring touch pays HOP_BONUS once — no era change, no transform, the ring stays open')
    step(g, {})
    ok(g.rival.score === HOP_BONUS && g.ring,
      'duel: the ring toll is once per ring — a second touch pays nothing')
    g.player.x = 200; g.player.y = 100
    step(g, {})
    ok(g.era === 2 && g.stats.transforms === 1,
      'duel: after the rival\'s toll the ring still carries the player\'s hop — the ladder is untouched')
  }

  // the rival at zero lives ends the duel — duelwon, on its own law
  {
    const g = makeGame({ seed: 8, duel: true })
    quiet(g)
    g.rival.invuln = 0
    g.rival.lives = 1
    g.hornets.push({ id: 901, kind: 'hornet', x: g.rival.x, y: g.rival.y, vx: 0, vy: 0, state: 'enter', t: 0, dir: 1, speed: 0.9 })
    step(g, {})
    ok(!g.rival.alive && g.rival.lives === 0 && g.end && g.end.reason === 'duelwon' && g.phase === 'over',
      'duel: the rival at zero lives ends the duel — duelwon, not gameover')
    ok(g.events.some((e) => e.t === 'duelwon') && g.events.some((e) => e.t === 'rivalDeath'),
      'duel: the rivalDeath and duelwon events carry the end')
    ok(g.lives === LIVES && g.end.reason !== 'gameover',
      'duel: the rival\'s death never spends the player\'s lives')
  }

  // the player still dies by the old law in a duel — the rival shares nothing
  {
    const g = makeGame({ seed: 9, duel: true })
    quiet(g)
    g.player.invuln = 0
    g.lives = 1
    g.hornets.push({ id: 902, kind: 'hornet', x: g.player.x, y: g.player.y, vx: 0, vy: 0, state: 'enter', t: 0, dir: 1, speed: 0.9 })
    step(g, {})
    ok(g.end && g.end.reason === 'gameover' && g.lives === 0 && g.rival.alive,
      'duel: the player at zero lives still follows the gameover law — the duel steals no death')
  }
}

// shell wiring pin — the numbers above are only a recipe if the shell plays them
{
  const shell = readFileSync(new URL('../src/games/EraHop/index.jsx', import.meta.url), 'utf8')
  ok(/engineVoice\(/.test(shell) && /startLoopEngine/.test(shell) && /stopLoopEngine/.test(shell),
    'shell: frame() drives the loop engine through engineVoice() and owns its lifecycle')
  ok(/duckTicks\s*=\s*DUCK_TICKS/.test(shell),
    'shell: shots duck the engine voice')
  ok(/pausedRef\.current[\s\S]{0,300}stopLoopEngine/.test(shell),
    'shell: pause stops the bed — it must not drone over the menu')
  // #7476 item 6 — craft animation is presentation-only: the sim never sees
  // the bank, but the shell must actually compute it and hand it to the draws
  ok(/const want = Math\.atan2\(pl\.vy, pl\.vx\)/.test(shell)
    && /draw\(ctx, pl\.x, pl\.y, pl\.heading, s\.tick, pl\.invuln > 0, bank, speedN\)/.test(shell),
    'shell: the craft banks from the velocity lag and the disc gets the speed (#7476 item 6)')
  ok(/drawScout\(ctx, h\.x, h\.y, hd, s\.tick, h\.state, h\.kind, s\.era\)/.test(shell),
    'shell: hornets are drawn with the current era — three silhouettes, one species (#7476 item 6)')
  // #7476 item 8 — the duel wiring: the rival's pad rides every fixed step,
  // the rival's airframe is painted, and the attract keys pick the mode
  ok(/step\(gs, keys, rivalPad\)/.test(shell)
    && /drawRival\(ctx, s\.rival\.x, s\.rival\.y, s\.rival\.heading/.test(shell)
    && /Digit2/.test(shell) && /Digit3/.test(shell)
    && /startPlay\('solo'\)/.test(shell),
    'shell: the duel is wired — rival pad per tick, rival drawn, mode keys on attract, tap stays solo (#7476 item 8)')
}

console.log(fail ? `erahopcheck: ${pass} ok, ${fail} FAILURES` : `erahopcheck: ${pass}/${pass} pins green`)
process.exit(fail ? 1 : 0)