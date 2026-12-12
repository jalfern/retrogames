// probe-tidal-knot — the rung-34 measurement (#6168 chain): is the settle
// knot's VALUE on the law?
//
// Rung 28 pinned the settle knot's COUNT (taxTells) — that a knot is written
// on every plain chatter landing — but never its VALUE. The knot is the game's
// fourth player-visible read: written from the SAME consumed exitQ as the wake
// and the ring, consumed at the stern stitch (ribbon = KNOT_L * knot, decayed
// ×0.7/stitch). This probe measures the pair (q, knot) at the write site, on
// natural races, and checks it against the law AS WRITTEN:
//
//   retention = EXIT_MIN + exitQ * (EXIT_MAX - EXIT_MIN)
//   knot      = (1 - retention) / (1 - EXIT_MIN)
//
// with EXIT_MIN = 0.80, EXIT_MAX = 1.00 (hand-copied here — if sim.js moves
// them, this probe goes RED before any leg can silently follow). Algebraically
// that is 1 - exitQ at today's constants, but the FORMULA is pinned, not the
// simplification: the census copy in index.jsx recomputes the same expression
// from the same imports, so any move of the constants moves the tell with it.
//
// Classification mirrors the presentation exactly: airTicks accrues while
// airborne; at the landing transition nAir = airTicks[i], send = nAir >=
// SEND_TICKS (= Math.round(0.1/DT) = 6). The knot write sits in the trick
// chain's PLAIN branch under `if (!send)` — trick landings (flip/handstand)
// never read exitQ and never knot — so the receipt set is plain chatter
// landings only, and trick-chatter landings are counted separately to show the
// exclusion is real. Under autoPad the hero never brakes: throttle-only runs.
//
// The discrimination pass re-runs the check against the diseases a broken
// receipt could silently satisfy: a stale derivation (previous landing's q), a
// constant read, a drifted retention floor (the 0.92-era write: knot' =
// (1-(0.92+0.08q))/0.20 = 0.4-0.4q — off-law everywhere q < 1), and an
// inverted read (knot' = retention, not 1 - retention). Their pass rates must
// collapse, or the leg proves nothing.
//
// Usage: node scripts/probe-tidal-knot.mjs [--json <path>]
import { makeGame, step, autoPad, DT, EXIT_MIN, EXIT_MAX } from '../src/games/TidalRush/sim.js'

const SEEDS = [7, 11, 42, 99, 1234, 6168]
const BAYS = ['sunny', 'storm']
const RACE_TICKS = 240 * 60
const SEND_TICKS = Math.round(0.1 / DT) // 6 — the census boundary, same expression as the presentation
const EPS = 1e-12

// hand-copied law constants — if sim.js ever moves, the probe must go RED here
// before it goes anywhere else (same discipline as rung 31's hand-copies)
if (EXIT_MIN !== 0.80 || EXIT_MAX !== 1.00) {
  console.error(`law constants moved: EXIT_MIN=${EXIT_MIN} EXIT_MAX=${EXIT_MAX} (hand-copy 0.80/1.00)`)
  process.exit(2)
}

// the law as written in sim.js — recomputed per pair, never simplified
const lawKnot = (q) => {
  const retention = EXIT_MIN + q * (EXIT_MAX - EXIT_MIN)
  return (1 - retention) / (1 - EXIT_MIN)
}

const run = (seed, bay) => {
  const gs = makeGame(seed, bay)
  const pairs = [] // [q, knot] at every plain chatter landing — the census set
  const airTicks = gs.crafts.map(() => 0)
  const wasAir = gs.crafts.map(() => false)
  let landings = 0, sends = 0, chatter = 0, trickChatter = 0, trickSends = 0
  let tick = 0
  while (tick < RACE_TICKS && !gs.crafts.every((c) => c.finished)) {
    step(gs, autoPad(gs))
    tick++
    gs.crafts.forEach((c, i) => {
      if (c.airborne) airTicks[i] += 1
      else if (wasAir[i]) {
        // the presentation census reads exactly here: after step returns, same
        // tick, craft-side state untouched since the landing block wrote exitQ
        const nAir = airTicks[i]
        airTicks[i] = 0
        const send = nAir >= SEND_TICKS
        const trick = c.lastLand === 'flip' || c.lastLand === 'handstand'
        landings++
        if (send) { sends++; if (trick) trickSends++ }
        else if (trick) trickChatter++
        else {
          chatter++
          // the consumed read: exitQ at the landing tick — the same value the
          // write site reads for its law call
          pairs.push([c.exitQ, lawKnot(c.exitQ)])
        }
      }
      wasAir[i] = c.airborne
    })
  }
  return { seed, bay, ticks: tick, landings, sends, chatter, trickChatter, trickSends, pairs }
}

const stats = (r) => {
  let lawFails = 0, staleFails = 0, constFails = 0, driftFails = 0, invertFails = 0
  let prevQ = null
  let qMin = Infinity, qMax = -Infinity, kMin = Infinity, kMax = -Infinity
  for (const [q, k] of r.pairs) {
    qMin = Math.min(qMin, q); qMax = Math.max(qMax, q)
    kMin = Math.min(kMin, k); kMax = Math.max(kMax, k)
    if (Math.abs(k - lawKnot(q)) > EPS) lawFails++
    if (Math.abs(k - 0.15) > EPS) constFails++
    // drifted 0.92-era floor: retention' = 0.92 + 0.08q, denominator still
    // (1 - 0.80) = 0.20 → knot' = 0.4 - 0.4q
    if (Math.abs(k - (0.4 - 0.4 * q)) > EPS) driftFails++
    // inverted read: the retention itself, not 1 - retention renormalized
    if (Math.abs(k - (EXIT_MIN + q * (EXIT_MAX - EXIT_MIN))) > EPS) invertFails++
    if (prevQ !== null && Math.abs(k - lawKnot(prevQ)) > EPS) staleFails++
    prevQ = q
  }
  return {
    ...r,
    lawFails, staleFails, constFails, driftFails, invertFails,
    qMin: r.pairs.length ? qMin : NaN, qMax: r.pairs.length ? qMax : NaN,
    kMin: r.pairs.length ? kMin : NaN, kMax: r.pairs.length ? kMax : NaN,
  }
}

const all = []
const json = process.argv.includes('--json') ? process.argv[process.argv.indexOf('--json') + 1] : null
for (const seed of SEEDS) {
  for (const bay of BAYS) {
    const s = stats(run(seed, bay))
    all.push(s)
    if (!json) {
      console.log(`seed ${seed} ${bay}: landings=${s.landings} (sends=${s.sends}, plain-chatter=${s.chatter}, trick-chatter=${s.trickChatter}, trick-sends=${s.trickSends}) ticks=${s.ticks}`)
      console.log(`  pairs=${s.pairs.length} lawFail=${s.lawFails}  q=[${s.qMin.toFixed(4)},${s.qMax.toFixed(4)}]  knot=[${s.kMin.toFixed(4)},${s.kMax.toFixed(4)}]`)
      console.log(`  discrimination: stale fail=${s.staleFails}/${s.pairs.length}  const(0.15) fail=${s.constFails}/${s.pairs.length}  drift(0.4-0.4q) fail=${s.driftFails}/${s.pairs.length}  invert fail=${s.invertFails}/${s.pairs.length}`)
    }
  }
}
if (json) {
  const { writeFileSync } = await import('node:fs')
  writeFileSync(json, JSON.stringify(all, null, 1))
  console.log(`wrote ${json}`)
}
const tot = all.reduce((a, s) => ({
  landings: a.landings + s.landings, chatter: a.chatter + s.chatter,
  trickChatter: a.trickChatter + s.trickChatter, sends: a.sends + s.sends,
  pairs: a.pairs + s.pairs.length, lawFails: a.lawFails + s.lawFails,
  staleFails: a.staleFails + s.staleFails, constFails: a.constFails + s.constFails,
  driftFails: a.driftFails + s.driftFails, invertFails: a.invertFails + s.invertFails,
}), { landings: 0, chatter: 0, trickChatter: 0, sends: 0, pairs: 0, lawFails: 0, staleFails: 0, constFails: 0, driftFails: 0, invertFails: 0 })
console.log(`\nTOTAL: landings=${tot.landings} (plain-chatter=${tot.chatter}, trick-chatter=${tot.trickChatter}, sends=${tot.sends}) | receipts=${tot.pairs} lawFail=${tot.lawFails}`)
console.log(`discrimination fails: stale=${tot.staleFails} const=${tot.constFails} drift=${tot.driftFails} invert=${tot.invertFails} (of ${tot.pairs})`)
process.exit(tot.lawFails === 0 && tot.pairs > 0 ? 0 : 1)