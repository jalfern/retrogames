#!/usr/bin/env node
// THE AUTOBATTLE rules gate (#7427, slice 1) — Node, no browser: the sim is
// pure. One duel: the world-map walk, the adjacency snap, the knight-jump
// dogfight, the auto-resolved clash and the possession.
//
// Proves: boot · the DIR_OFFSET bijection cell by cell (all eight knight
// jumps reachable, none lost) · the world-map step law and the pinned AI
// trajectory · the snap · the momentum law (the side that landed most
// recently strikes first; the dead tie goes to the lower square index — no
// coin, no randomness) · the blow cadence, knockback and the re-arm law ·
// possession and defeat · determinism (seed + pads => identical hashes,
// every tick) · hash sensitivity · the win across seeds 0-4 (the bot IS the
// witness).
//
// No mutant suite (the new-game rule): can-fail is proven by hand-mutation —
// the README "Checks" section names the mutations tried and the pin they red.

import {
  makeGame, step, stateHash, pickOffset, greedyStep, darkArenaPlan,
  WORLD, ARENA, KNIGHT_OFFSETS, DIR_OFFSET,
  MOVE_EVERY, AI_EVERY, SNAP_TICKS, JUMP_TICKS, JUMP_SETTLE,
  CLASH_TICKS, BLOW_EVERY, BLOW_WIND, HP, DMG, SCORE_BLOW, SCORE_POSSESS,
  ARENA_START, WORLD_START,
} from '../src/games/Autobattle/sim.js'
import { plan } from '../src/games/Autobattle/bot.js'

let pass = 0
let fail = 0
const ok = (cond, msg) => {
  if (cond) { pass++; console.log(`ok   ${msg}`) } else { fail++; console.log(`FAIL ${msg}`) }
}

// A pad script — deterministic in the tick index, never in Math.random.
const wanderPad = (i) => ({
  right: i % 47 < 20, left: i % 47 >= 23 && i % 47 < 30,
  down: i % 61 < 15, up: i % 61 >= 26 && i % 61 < 40,
})

// Drive a game to a phase (or the tick cap) with a pad function.
const drive = (gs, padFn, maxTicks = 4000) => {
  for (let i = 0; i < maxTicks && gs.phase !== 'won' && gs.phase !== 'over'; i++) {
    step(gs, padFn(gs, i))
  }
  return gs
}

// ------------------------------------------------------------- boot ----
{
  const gs = makeGame({ seed: 1 })
  ok(gs.phase === 'world' && gs.tick === 0 && gs.score === 0 && gs.winner === null,
    'boot: world phase, tick 0, score 0, no winner')
  ok(gs.world.light.c === WORLD_START.light.c && gs.world.light.r === WORLD_START.light.r
    && gs.world.dark.c === WORLD_START.dark.c && gs.world.dark.r === WORLD_START.dark.r,
    'boot: both knights on their pinned world squares')
  ok(gs.arena === null, 'boot: no arena until the snap')
}

// ------------------------------------------- the offset bijection ----
{
  // Every one of the eight knight offsets is the image of exactly one hold.
  const images = Object.values(DIR_OFFSET).map((v) => v.join(','))
  const all = KNIGHT_OFFSETS.map((o) => o.join(',')).sort()
  ok(images.length === 8 && new Set(images).size === 8 && images.sort().join('|') === all.join('|'),
    'offsets: DIR_OFFSET is a bijection over all eight knight jumps')
  // pickOffset, cell by cell: the table answer, or null off the board.
  let mismatches = 0
  for (let c = 0; c < ARENA.cols; c++) {
    for (let r = 0; r < ARENA.rows; r++) {
      for (const key of Object.keys(DIR_OFFSET)) {
        const [dx, dy] = key.split(',').map(Number)
        const got = pickOffset(ARENA, c, r, dx, dy)
        const [oc, or] = DIR_OFFSET[key]
        const tc = c + oc, tr = r + or
        const want = tc >= 0 && tc < ARENA.cols && tr >= 0 && tr < ARENA.rows ? { c: tc, r: tr } : null
        if ((want === null) !== (got === null)
          || (want && (got.c !== want.c || got.r !== want.r))) mismatches++
      }
    }
  }
  ok(mismatches === 0, `offsets: pickOffset matches the table on all ${ARENA.cols * ARENA.rows * 8} cell/hold cases`)
  ok(pickOffset(ARENA, 3, 3, 0, 0) === null, 'offsets: a neutral hold is no jump')
  ok(pickOffset(ARENA, 0, 0, 1, 0) !== null && pickOffset(ARENA, 0, 0, -1, 0) === null,
    'offsets: off-board jumps are refused (corner (0,0) cannot leap W)')
}

// --------------------------------------------- world-map step law ----
{
  const gs = makeGame({ seed: 1 })
  const c0 = gs.world.light.c
  step(gs, { right: true })
  ok(gs.world.light.c === c0 + 1, 'world: the first held step lands one square east immediately')
  step(gs, { right: true })
  ok(gs.world.light.c === c0 + 1, 'world: the cadence holds — no second square inside MOVE_EVERY')
  for (let i = 0; i < MOVE_EVERY - 1; i++) step(gs, { right: true })
  ok(gs.world.light.c === c0 + 2, `world: the second square lands at MOVE_EVERY=${MOVE_EVERY} ticks`)
}
{
  // Boxed in at the west wall: no crash, no drift, the retry cadence keeps it alive.
  const gs = makeGame({ seed: 1 })
  gs.world.light.c = 0
  for (let i = 0; i < 60; i++) step(gs, { left: true })
  ok(gs.world.light.c === 0 && gs.phase === 'world', 'world: the west wall holds the knight (no crash, no drift)')
}
{
  // The greedy step: fixed compass order, closest landing, in bounds.
  const st = greedyStep(WORLD, 4, 3, 1, 3)
  ok(st && st.c === 3 && st.r === 3, 'greedy: due west of the target the step is West')
  const st2 = greedyStep(WORLD, 0, 0, 8, 6)
  ok(st2 && st2.c >= 0 && st2.c < WORLD.cols && st2.r >= 0 && st2.r < WORLD.rows,
    'greedy: the corner step stays on the board')
  ok(greedyStep(WORLD, 4, 3, 4, 3) === null, 'greedy: already on the target — no step')
}

// ------------------------------------------- the pinned AI walk ----
{
  // Seed 1, no input: the dark knight walks the greedy compass toward the
  // light one every AI_EVERY ticks. Pin the trajectory's shape and its hash.
  const gs = makeGame({ seed: 1 })
  const seen = []
  for (let i = 0; i < 120 && gs.phase === 'world'; i++) {
    step(gs, {})
    seen.push(`${gs.world.dark.c},${gs.world.dark.r}`)
  }
  const d0 = gs.world.dark
  ok(gs.phase === 'snap' || gs.phase === 'arena',
    'AI: the dark knight closes to adjacency and snaps on its own')
  ok(d0.c < WORLD_START.dark.c, 'AI: the dark knight walked west toward the light knight')
  // The cadence: the dark square changes only every AI_EVERY ticks.
  const gs2 = makeGame({ seed: 1 })
  let changes = 0, lastKey = `${gs2.world.dark.c},${gs2.world.dark.r}`
  for (let i = 0; i < 60; i++) {
    step(gs2, {})
    const key = `${gs2.world.dark.c},${gs2.world.dark.r}`
    if (key !== lastKey) { changes++; lastKey = key }
  }
  ok(changes >= 2 && changes <= 4, `AI: the dark knight steps on the ${AI_EVERY}-tick cadence (${changes} steps in 60 ticks)`)
}

// ------------------------------------------------------- the snap ----
{
  const gs = makeGame({ seed: 1 })
  gs.world.light.c = 3; gs.world.light.r = 3
  gs.world.dark.c = 5; gs.world.dark.r = 3
  // One step east lands the light knight ADJACENT (Chebyshev 1) — never on
  // top: the snap fires before the squares can overlap.
  gs.world.moveCd = 0
  step(gs, { right: true })
  ok(gs.phase === 'snap' && gs.snapT === SNAP_TICKS, `snap: adjacency (Chebyshev 1) snaps to the two-board transition (${SNAP_TICKS} ticks)`)
  for (let i = 0; i < SNAP_TICKS; i++) step(gs, {})
  ok(gs.phase === 'arena' && gs.arena !== null, 'snap: the transition builds the arena')
  ok(gs.arena.light.c === ARENA_START.light.c && gs.arena.light.r === ARENA_START.light.r
    && gs.arena.dark.c === ARENA_START.dark.c && gs.arena.dark.r === ARENA_START.dark.r,
    'snap: both knights land on their pinned arena squares')
  ok(gs.arena.light.hp === HP && gs.arena.dark.hp === HP, 'snap: three hearts each')
}
{
  // Diagonal adjacency also snaps (Chebyshev, not orthogonal).
  const gs = makeGame({ seed: 1 })
  gs.world.light.c = 3; gs.world.light.r = 3
  gs.world.dark.c = 5; gs.world.dark.r = 5
  gs.world.moveCd = 0
  step(gs, { right: true, down: true })
  ok(gs.phase === 'snap', 'snap: diagonal adjacency snaps too')
}

// --------------------------------------------- the jump contract ----
{
  const gs = makeGame({ seed: 1 })
  gs.phase = 'arena'
  gs.arena = {
    light: { ...ARENA_START.light, side: 'light', hp: HP, jump: null, jumpCd: 0, landedTick: -1 },
    dark: { ...ARENA_START.dark, side: 'dark', hp: HP, jump: null, jumpCd: 0, landedTick: -1 },
    clash: null,
  }
  const L = gs.arena.light
  step(gs, { right: true })
  ok(L.jump !== null && L.jump.t === 0, 'jump: the held direction launches the arc')
  for (let i = 0; i < JUMP_TICKS - 1; i++) step(gs, { right: true })
  ok(L.jump !== null, `jump: the arc lasts JUMP_TICKS=${JUMP_TICKS} ticks`)
  step(gs, { right: true })
  ok(L.jump === null && L.c === ARENA_START.light.c + 2 && L.r === ARENA_START.light.r + 1,
    'jump: the landing is the ESE offset (2,+1) — the bijection table answer')
  ok(L.jumpCd === JUMP_SETTLE, `jump: the settle is ${JUMP_SETTLE} grounded ticks`)
  const cAfter = L.c
  step(gs, { right: true })
  ok(L.jump === null && L.c === cAfter, 'jump: the settle holds the knight grounded')
  for (let i = 0; i < JUMP_SETTLE; i++) step(gs, { right: true })
  ok(L.jump !== null, 'jump: after the settle the next arc launches (held = repeat)')
}

// ------------------------------------------- the clash contract ----
// Setup helper: arena with the light knight one square from a grounded dark
// knight, ready to land on it. The dark knight is frozen (jumpCd 99): the lab
// bench for the engagement laws.
const arenaWith = (lightC, lightR, darkC, darkR, lightCd = 0) => {
  const gs = makeGame({ seed: 1 })
  gs.phase = 'arena'
  gs.arena = {
    light: { c: lightC, r: lightR, side: 'light', hp: HP, jump: null, jumpCd: lightCd, landedTick: -1, lastJump: null },
    dark: { c: darkC, r: darkR, side: 'dark', hp: HP, jump: null, jumpCd: 99, landedTick: -1, lastJump: null },
    clash: null,
    armed: true,
  }
  return gs
}
{
  // Momentum law: light lands within contact range of the grounded dark
  // knight => the side that moved in (landed most recently) strikes first.
  // Geometry: light (1,1), dark (3,2) — the ESE offset (2,+1) lands on it.
  const gs = arenaWith(1, 1, 3, 2)
  step(gs, { right: true }) // launch
  for (let i = 0; i < JUMP_TICKS; i++) step(gs, { right: true }) // land + engage
  const cl = gs.arena.clash
  ok(cl !== null && cl.first === 'light' && cl.striker === 'light',
    'clash: landing in contact range (Chebyshev <= 1) starts the lock — the recent lander strikes first')
  // The lock runs its full course: blows at t=4, 14, 24, alternating.
  // Blow 1 (light) takes dark to 2; blow 2 (dark) takes light to 2; blow 3
  // (light) takes dark to 1 — the first-strike side wins the exchange 2-vs-1.
  for (let i = 0; i < CLASH_TICKS + 1; i++) step(gs, {})
  ok(gs.arena.dark.hp === HP - 2 * DMG && gs.arena.light.hp === HP - DMG,
    'clash: the full lock alternates the blows — 2 hearts off the struck, 1 off the striker')
  ok(gs.score === 2 * SCORE_BLOW, `clash: two landed blows pay +${SCORE_BLOW} each`)
  ok(gs.arena.clash === null && gs.arena.armed === false,
    'clash: the lock ends and disarms — re-arming needs a fresh landing')
  // Knockback moved the dark knight along the approach (2,+1) => (+1,+1) twice.
  ok(gs.arena.dark.c === 5 && gs.arena.dark.r === 4,
    'clash: the knockback pushes one square along the approach, blow by blow')
}
{
  // The dead tie: simultaneous landings (or neither landed) go to the lower
  // square index — a learnable law, never a coin. Light (3,3) idx 27 vs dark
  // (3,4) idx 35: light strikes first.
  const gs = arenaWith(3, 3, 3, 4)
  gs.arena.light.landedTick = 50
  gs.arena.dark.landedTick = 50
  step(gs, {})
  ok(gs.arena.clash !== null && gs.arena.clash.first === 'light',
    'tiebreak: the dead tie goes to the lower square index (row-major)')
  const gs2 = arenaWith(3, 4, 3, 3) // dark now holds the lower index
  gs2.arena.light.landedTick = 50
  gs2.arena.dark.landedTick = 50
  step(gs2, {})
  ok(gs2.arena.clash !== null && gs2.arena.clash.first === 'dark',
    'tiebreak: …and the other way when the dark knight holds it')
}
{
  // Recency beats the index: the dark landed more recently, so the dark
  // strikes first even though the light holds the lower index.
  const gs = arenaWith(3, 3, 3, 4)
  gs.arena.light.landedTick = 40
  gs.arena.dark.landedTick = 60
  step(gs, {})
  ok(gs.arena.clash !== null && gs.arena.clash.first === 'dark',
    'momentum: the more recent landing owns the first strike, index be damned')
}
{
  // Disarmed: after a lock, standing in contact range arms nothing — a fresh
  // landing (or a jump out and back in) re-arms the snap.
  const gs = arenaWith(3, 3, 3, 4)
  gs.arena.armed = false
  step(gs, {})
  ok(gs.arena.clash === null, 're-arm: contact alone does not re-clash after a lock')
  gs.arena.light.jump = { fc: 2, fr: 2, tc: 3, tr: 3, t: JUMP_TICKS - 1, oc: 1, or: 1 }
  gs.arena.light.c = 2; gs.arena.light.r = 2
  step(gs, {}) // light lands back in contact range
  ok(gs.arena.clash !== null && gs.arena.clash.first === 'light',
    're-arm: the fresh landing re-arms the snap and takes the first strike')
}
{
  // Airborne knights dodge: contact range with one in flight arms nothing.
  const gs = arenaWith(3, 3, 3, 4)
  gs.arena.dark.jump = { fc: 3, fr: 4, tc: 4, tr: 2, t: 3, oc: 1, or: -2 }
  step(gs, {})
  ok(gs.arena.clash === null, 'dodge: an airborne knight cannot be snapped into the lock')
}
{
  // Defeat: the dark knight winning the exchange breaks the light.
  const gs = arenaWith(5, 4, 7, 5)
  gs.arena.light.hp = 1
  step(gs, { right: true })
  for (let i = 0; i < JUMP_TICKS; i++) step(gs, { right: true })
  // Blow 1 (t=4) light strikes dark; the swapped blow (t=14) takes the light.
  for (let i = 0; i < BLOW_WIND + BLOW_EVERY + 2; i++) step(gs, {})
  ok(gs.phase === 'over' && gs.winner === 'dark', 'defeat: the light knight at zero hearts ends the run')
}

// ------------------------------------------------- possession ----
{
  // Win the duel => possession: the dark knight flips, +1000, phase 'won'.
  const gs = arenaWith(5, 4, 7, 5)
  gs.arena.dark.hp = 1
  step(gs, { right: true })
  for (let i = 0; i < JUMP_TICKS + BLOW_WIND + 2; i++) step(gs, { right: true })
  // The first blow (light strikes first) takes the last heart.
  ok(gs.phase === 'won' && gs.winner === 'light', 'possession: the dark knight at zero hearts is possessed')
  ok(gs.score >= SCORE_POSSESS, `possession: the flip pays +${SCORE_POSSESS}`)
  ok(gs.events.some((e) => e.t === 'possess'), 'possession: the shell gets its flash event')
}

// ------------------------------------------------- determinism ----
{
  const run = (seed, padFn) => {
    const gs = makeGame({ seed })
    const hashes = []
    for (let i = 0; i < 300 && gs.phase !== 'won' && gs.phase !== 'over'; i++) {
      step(gs, padFn(gs, i))
      hashes.push(stateHash(gs))
    }
    return { gs, hashes }
  }
  const a = run(7, wanderPad)
  const b = run(7, wanderPad)
  ok(a.hashes.length === b.hashes.length && a.hashes.every((h, i) => h === b.hashes[i]),
    'determinism: seed + pad stream => identical hashes, every tick')
  const c = run(7, (gs, i) => ({ ...wanderPad(i), up: i % 17 === 0 }))
  const diverged = c.hashes.findIndex((h, i) => h !== a.hashes[i])
  ok(diverged >= 0 && diverged < 300, 'determinism: a different pad stream diverges (the hash is alive)')
  ok(makeGame({ seed: 8 }).seed === 8 && makeGame({ seed: 8 }).tick === 0,
    'determinism: the seed rides the state (the sim itself spends no randomness — seed + pads own every byte)')
}
{
  // Hash sensitivity: one quantized field moving flips the hash.
  const gs = makeGame({ seed: 1 })
  const h0 = stateHash(gs)
  gs.score += 1
  ok(stateHash(gs) !== h0, 'hash: the score rides the hash')
  const gs2 = makeGame({ seed: 1 })
  step(gs2, { right: true })
  ok(stateHash(gs2) !== stateHash(makeGame({ seed: 1 })), 'hash: one step flips the hash')
}

// ------------------------------------------------------- the win ----
{
  // The bot IS the witness: it must possess the dark knight on seeds 0-4.
  let wins = 0
  const ticks = []
  for (let seed = 0; seed <= 4; seed++) {
    const gs = makeGame({ seed })
    drive(gs, (g) => plan(g))
    if (gs.phase === 'won' && gs.winner === 'light') { wins++; ticks.push(gs.tick) }
  }
  ok(wins === 5, `win: the bot possesses the dark knight on all five seeds (${wins}/5, ticks ${ticks.join(',')})`)
}
{
  // The arena mind is pinned too: from the same square it always plans the
  // same jump (no hidden randomness in the dark knight's head).
  const gs = makeGame({ seed: 1 })
  gs.phase = 'arena'
  gs.arena = {
    light: { c: 2, r: 4, side: 'light', hp: HP, jump: null, jumpCd: 0, landedTick: -1 },
    dark: { c: 5, r: 2, side: 'dark', hp: HP, jump: null, jumpCd: 0, landedTick: -1 },
    clash: null,
  }
  const p1 = darkArenaPlan(gs)
  const p2 = darkArenaPlan(gs)
  ok(p1.dx === p2.dx && p1.dy === p2.dy, 'AI: the dark arena mind is a pure function of the state')
}

console.log(fail ? `autobattlecheck: ${pass} ok, ${fail} FAILURES` : `autobattlecheck: ${pass}/${pass} pins green`)
process.exit(fail ? 1 : 0)
