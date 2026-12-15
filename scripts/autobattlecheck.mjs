#!/usr/bin/env node
// THE AUTOBATTLE rules gate (#7427, slices 1-2) — Node, no browser: the sim
// is pure. One duel: the world-map walk, the adjacency snap, the arena
// dogfight, the auto-resolved clash and the possession. Slice 2 fields the
// dark BISHOP: the diagonal world walk, the diagonal arena glide and the
// per-form move contracts (the knight keeps the L-jump).
//
// Proves: boot · the move contracts cell by cell (the knight's DIR_OFFSET
// bijection over all eight L-jumps; the bishop's BISHOP_DIR table — every
// diagonal the image of exactly two holds) · the world-map step law, the
// bishop's colour-parity law and the pinned AI trajectory · the snap (forms
// ride into the arena) · the momentum law (the side that landed most recently
// strikes first; a dead tie goes to the lower square index — no coin) · the
// blow cadence, knockback and the re-arm law · possession and defeat ·
// determinism (seed + pads => identical hashes, every tick) · hash
// sensitivity (the form rides it) · the win across seeds 0-4 (the bot IS the
// witness — the light knight possesses the dark bishop).
//
// No mutant suite (the new-game rule): can-fail is proven by hand-mutation —
// the README "Checks" section names the mutations tried and the pin they red.

import {
  makeGame, step, stateHash, pickOffset, greedyStep, greedyDiagStep, darkArenaPlan,
  WORLD, ARENA, KNIGHT_OFFSETS, DIR_OFFSET, BISHOP_OFFSETS, BISHOP_DIR,
  ROOK_OFFSETS, ROOK_DIR,
  FORMS, offsetsFor,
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
    'boot: both pieces on their pinned world squares')
  ok(gs.world.light.form === 'knight' && gs.world.dark.form === 'bishop',
    'boot: the cast — the light knight, the dark bishop (slice 2)')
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

// ---------------------------------------- the bishop's move contract ----
{
  // BISHOP_DIR: every diagonal is the image of exactly two holds — the four
  // diagonals tile the eight holds two-to-one, never a knight's L among them.
  const images = Object.values(BISHOP_DIR).map((v) => v.join(','))
  const all = BISHOP_OFFSETS.map((o) => o.join(','))
  const counts = all.map((a) => images.filter((b) => b === a).length)
  ok(images.length === 8 && counts.every((n) => n === 2),
    'bishop: BISHOP_DIR maps the eight holds onto the four diagonals two-to-one')
  ok(BISHOP_OFFSETS.every(([dc, dr]) => dc !== 0 && dr !== 0 && Math.abs(dc) === Math.abs(dr)),
    'bishop: the offsets are pure diagonals — the bishop never steps orthogonally')
  // pickOffset, cell by cell, for the bishop form.
  let mismatches = 0
  for (let c = 0; c < ARENA.cols; c++) {
    for (let r = 0; r < ARENA.rows; r++) {
      for (const key of Object.keys(BISHOP_DIR)) {
        const [dx, dy] = key.split(',').map(Number)
        const got = pickOffset(ARENA, c, r, dx, dy, 'bishop')
        const [oc, or] = BISHOP_DIR[key]
        const tc = c + oc, tr = r + or
        const want = tc >= 0 && tc < ARENA.cols && tr >= 0 && tr < ARENA.rows ? { c: tc, r: tr } : null
        if ((want === null) !== (got === null)
          || (want && (got.c !== want.c || got.r !== want.r))) mismatches++
      }
    }
  }
  ok(mismatches === 0, `bishop: pickOffset(form) matches the table on all ${ARENA.cols * ARENA.rows * 8} cell/hold cases`)
  ok(pickOffset(ARENA, 0, 0, 1, 0, 'bishop') !== null && pickOffset(ARENA, 0, 0, -1, 0, 'bishop') === null,
    'bishop: off-board glides are refused (corner (0,0) holds W = NW, off the board)')
  // The roster: the form table answers, and an unknown form rides the knight.
  ok(FORMS.knight.offsets === KNIGHT_OFFSETS && FORMS.bishop.offsets === BISHOP_OFFSETS
    && offsetsFor('bishop') === BISHOP_OFFSETS && offsetsFor(undefined) === KNIGHT_OFFSETS,
    'forms: the roster answers offsetsFor — an unknown form defaults to the knight contract')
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
{
  // The bishop's greedy diagonal walk: the pinned BISHOP_OFFSETS order breaks
  // ties; on-target is no step; every step stays on the board.
  const st = greedyDiagStep(WORLD, 4, 3, 1, 3)
  ok(st && st.c === 3 && st.r === 4, 'bishop walk: SW wins the (3,4)/(3,2) tie by BISHOP_OFFSETS order')
  ok(greedyDiagStep(WORLD, 4, 3, 4, 3) === null, 'bishop walk: already on the target — no step')
  const st2 = greedyDiagStep(WORLD, 0, 0, 8, 6)
  ok(st2 && st2.c === 1 && st2.r === 1, 'bishop walk: the corner step is the one diagonal on the board')
}

// ------------------------------------------- the pinned AI walk ----
{
  // Seed 1, no input: the dark bishop strides the greedy diagonals toward the
  // light one every AI_EVERY ticks. Pin the trajectory ITSELF — the exact
  // square sequence and the snap tick — so any other walk law goes red.
  const gs = makeGame({ seed: 1 })
  const path = [`${gs.world.dark.c},${gs.world.dark.r}`]
  for (let i = 0; i < 120 && gs.phase === 'world'; i++) {
    step(gs, {})
    const k = `${gs.world.dark.c},${gs.world.dark.r}`
    if (k !== path[path.length - 1]) path.push(k)
  }
  ok(gs.phase === 'snap' || gs.phase === 'arena',
    'AI: the dark bishop closes to adjacency and snaps on its own')
  ok(path.join(' -> ') === '7,3 -> 6,4 -> 5,3 -> 4,4 -> 3,3 -> 2,4',
    `AI: the bishop's pinned trajectory is the diagonal walk (${path.join(' -> ')})`)
  ok(gs.phase === 'snap' && gs.tick === 100 && gs.snapT === SNAP_TICKS,
    `AI: the snap fires at tick 100 — five ${AI_EVERY}-tick diagonal strides`)
  // The cadence: the dark square changes only every AI_EVERY ticks.
  const gs2 = makeGame({ seed: 1 })
  let changes = 0, lastKey = `${gs2.world.dark.c},${gs2.world.dark.r}`
  for (let i = 0; i < 60; i++) {
    step(gs2, {})
    const key = `${gs2.world.dark.c},${gs2.world.dark.r}`
    if (key !== lastKey) { changes++; lastKey = key }
  }
  ok(changes === 3, `AI: the dark bishop steps on the ${AI_EVERY}-tick cadence (${changes} steps in 60 ticks)`)
}
{
  // The bishop's colour-parity law: diagonal steps never change (c+r) % 2 —
  // it stays on its own colour forever, whatever the chase throws at it.
  const gs = makeGame({ seed: 1 })
  const parity0 = (gs.world.dark.c + gs.world.dark.r) % 2
  let drifted = false
  for (let i = 0; i < 300 && gs.phase === 'world'; i++) {
    // a wanderPad light knight so the chase target keeps moving
    step(gs, { right: i % 47 < 20, left: i % 47 >= 23 && i % 47 < 30, down: i % 61 < 15 })
    if ((gs.world.dark.c + gs.world.dark.r) % 2 !== parity0) drifted = true
  }
  ok(!drifted, 'bishop walk: the dark bishop never leaves its colour parity')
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
    'snap: both pieces land on their pinned arena squares')
  ok(gs.arena.light.form === 'knight' && gs.arena.dark.form === 'bishop',
    'snap: the forms ride into the arena — the knight keeps the L-jump, the bishop the glide')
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
{
  // The bishop's arena contract: the diagonal glide, not the L-jump. The form
  // rides the piece — the light side fields a bishop here and the shared
  // actuator answers with BISHOP_DIR.
  const gs = makeGame({ seed: 1 })
  gs.phase = 'arena'
  gs.arena = {
    light: { ...ARENA_START.light, side: 'light', form: 'bishop', hp: HP, jump: null, jumpCd: 0, landedTick: -1, lastJump: null },
    dark: { ...ARENA_START.dark, side: 'dark', form: 'knight', hp: HP, jump: null, jumpCd: 99, landedTick: -1, lastJump: null },
    clash: null,
    armed: false, // the lab bench: the frozen dark knight cannot engage
  }
  const L = gs.arena.light
  step(gs, { right: true })
  ok(L.jump !== null && L.jump.t === 0, 'bishop jump: the held direction launches the glide arc')
  for (let i = 0; i < JUMP_TICKS; i++) step(gs, { right: true })
  ok(L.jump === null && L.c === ARENA_START.light.c + 1 && L.r === ARENA_START.light.r + 1,
    'bishop jump: the landing is the SE offset (1,+1) — E takes SE, the bishop table answer')
  ok(L.jumpCd === JUMP_SETTLE, 'bishop jump: the settle is the same grounded ticks')
}
{
  // Off-board glides are refused: the SE corner cannot glide E (SE is off).
  const gs = makeGame({ seed: 1 })
  gs.phase = 'arena'
  gs.arena = {
    light: { c: ARENA.cols - 1, r: ARENA.rows - 1, side: 'light', form: 'bishop', hp: HP, jump: null, jumpCd: 0, landedTick: -1, lastJump: null },
    dark: { ...ARENA_START.dark, side: 'dark', form: 'knight', hp: HP, jump: null, jumpCd: 99, landedTick: -1, lastJump: null },
    clash: null,
    armed: false,
  }
  step(gs, { right: true })
  ok(gs.arena.light.jump === null, 'bishop jump: off-board glides are refused (the SE corner cannot glide E)')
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
  // The bishop can engage: its glide lands in contact range and the
  // momentum law is form-blind — the piece that landed most recently strikes.
  // Geometry: light knight frozen at (3,3), dark bishop at (5,5) — the NW
  // glide (-1,-1) lands it at (4,4), Chebyshev 1 away.
  const gs = makeGame({ seed: 1 })
  gs.phase = 'arena'
  gs.arena = {
    light: { c: 3, r: 3, side: 'light', form: 'knight', hp: HP, jump: null, jumpCd: 99, landedTick: -1, lastJump: null },
    dark: { c: 5, r: 5, side: 'dark', form: 'bishop', hp: HP, jump: null, jumpCd: 0, landedTick: -1, lastJump: null },
    clash: null,
    armed: true,
  }
  step(gs, { left: true }) // the frozen light knight cannot answer; the bishop glides
  for (let i = 0; i < JUMP_TICKS; i++) step(gs, { left: true })
  const cl = gs.arena.clash
  ok(cl !== null && cl.first === 'dark' && cl.striker === 'dark',
    'clash: the bishop engages on its glide — the recent lander strikes, form be damned')
  for (let i = 0; i < CLASH_TICKS + 1; i++) step(gs, {})
  ok(gs.arena.light.hp === HP - 2 * DMG && gs.arena.dark.hp === HP - DMG,
    'clash: the bishop\'s lock alternates the same way — 2 hearts off the struck, 1 off the striker')
  // Knockback along the glide vector (-1,-1): the light knight slid (3,3)->(1,1),
  // the dark bishop (4,4)->(3,3) on the swapped blow.
  ok(gs.arena.light.c === 1 && gs.arena.light.r === 1 && gs.arena.dark.c === 3 && gs.arena.dark.r === 3,
    'clash: the knockback is form-blind — both pieces slide along the glide vector')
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
  const gs3 = makeGame({ seed: 1 })
  gs3.world.dark.form = 'knight' // the cast itself is a byte of the state
  ok(stateHash(gs3) !== stateHash(makeGame({ seed: 1 })), 'hash: the form rides the hash')
}

// ------------------------------------------------------- the win ----
{
  // The bot IS the witness: it must possess the dark bishop on seeds 0-4.
  let wins = 0
  const ticks = []
  for (let seed = 0; seed <= 4; seed++) {
    const gs = makeGame({ seed })
    drive(gs, (g) => plan(g))
    if (gs.phase === 'won' && gs.winner === 'light') { wins++; ticks.push(gs.tick) }
  }
  ok(wins === 5, `win: the bot possesses the dark bishop on all five seeds (${wins}/5, ticks ${ticks.join(',')})`)
}
{
  // The arena mind is pinned too: from the same square it always plans the
  // same jump (no hidden randomness in the dark side's head).
  const gs = makeGame({ seed: 1 })
  gs.phase = 'arena'
  gs.arena = {
    light: { c: 2, r: 4, side: 'light', form: 'knight', hp: HP, jump: null, jumpCd: 0, landedTick: -1 },
    dark: { c: 5, r: 2, side: 'dark', form: 'knight', hp: HP, jump: null, jumpCd: 0, landedTick: -1 },
    clash: null,
  }
  const p1 = darkArenaPlan(gs)
  const p2 = darkArenaPlan(gs)
  ok(p1.dx === p2.dx && p1.dy === p2.dy, 'AI: the dark arena mind is a pure function of the state')
}
{
  // The mind is form-aware: the bishop plans its closest DIAGONAL — from
  // (5,2) to the light knight at (2,4), SW (4,3) is the nearest glide.
  const gs = makeGame({ seed: 1 })
  gs.phase = 'arena'
  gs.arena = {
    light: { c: 2, r: 4, side: 'light', form: 'knight', hp: HP, jump: null, jumpCd: 0, landedTick: -1 },
    dark: { c: 5, r: 2, side: 'dark', form: 'bishop', hp: HP, jump: null, jumpCd: 0, landedTick: -1 },
    clash: null,
  }
  const p = darkArenaPlan(gs)
  ok(p.dx === -1 && p.dy === 1, 'AI: the dark bishop plans the glide that lands closest (SW from (5,2))')
}

// --------------------------------------------- slice 3: the rook answers ----
{
  // boot: the rook waits on its pinned square, dormant — the cast is complete
  const gs = makeGame({ seed: 1 })
  ok(gs.world.rook.c === WORLD_START.rook.c && gs.world.rook.r === WORLD_START.rook.r
    && gs.world.rook.form === 'rook',
    'rook: the rook boots on its pinned square, dormant')
  ok(gs.world.rookDeployed === false && gs.world.rookActive === false,
    'rook: dormant until the player toggles to it')
  ok(gs.world.rook.r - WORLD_START.light.r === 2 && gs.world.rook.c === WORLD_START.light.c,
    'rook: the rook waits below the knight — strictly farther from the bishop (the chase pins survive)')
  ok(FORMS.rook && FORMS.rook.offsets === ROOK_OFFSETS && FORMS.rook.dir === ROOK_DIR,
    'rook: FORMS fields the rook contract')
}
{
  // The ROOK_DIR table: 2-to-1 onto the four cardinals (the mirror of the
  // bishop table) — cardinal holds map to themselves, diagonal holds take the
  // cardinal half a step clockwise (SE->S, SW->W, NW->N, NE->E).
  const images = Object.values(ROOK_DIR).map((v) => v.join(','))
  const counts = {}
  for (const v of images) counts[v] = (counts[v] || 0) + 1
  ok(Object.keys(counts).length === 4 && Object.values(counts).every((n) => n === 2)
    && Object.keys(counts).sort().join('|') === ROOK_OFFSETS.map((o) => o.join(',')).sort().join('|'),
    'rook: ROOK_DIR is 2-to-1 onto the four cardinals — every cardinal, exactly two holds')
  ok(ROOK_DIR['1,1'].join(',') === '0,2' && ROOK_DIR['-1,1'].join(',') === '-2,0'
    && ROOK_DIR['-1,-1'].join(',') === '0,-2' && ROOK_DIR['1,-1'].join(',') === '2,0',
    'rook: diagonal holds take the cardinal half a step clockwise')
  ok(ROOK_DIR['1,0'].join(',') === '2,0' && ROOK_DIR['0,1'].join(',') === '0,2'
    && ROOK_DIR['-1,0'].join(',') === '-2,0' && ROOK_DIR['0,-1'].join(',') === '0,-2',
    'rook: cardinal holds map to themselves')
}
{
  // The corrected parity law: a 2-stride PRESERVES (c+r) parity exactly like
  // the bishop's glide — the rook/bishop mirror is grammatical (cardinal vs
  // diagonal), never a parity flip.
  ok(ROOK_OFFSETS.every(([dc, dr]) => (dc + dr) % 2 === 0),
    'rook: every stride preserves parity — the earlier parity-flip claim was chess-inaccurate')
}
{
  // The toggle law: a rising edge wakes the rook and deploys it forever; a
  // second edge returns the knight — the deployment latch never unset.
  const gs = makeGame({ seed: 1 })
  step(gs, { toggle: true })
  ok(gs.world.rookActive === true && gs.world.rookDeployed === true,
    'toggle: SPACE wakes the rook — deployed, and the pad drives it')
  ok(gs.events.some((e) => e.t === 'toggle' && e.to === 'rook'),
    'toggle: the toggle event rides the stream')
  step(gs, { toggle: true })
  ok(gs.world.rookActive === false && gs.world.rookDeployed === true,
    'toggle: the second edge returns the knight — the rook stays deployed')
}
{
  // The rook's world walk: TWO squares per MOVE_EVERY on the held cardinal;
  // the dormant knight does not move while the rook walks.
  const gs = makeGame({ seed: 1 })
  step(gs, { toggle: true })
  gs.world.moveCd = 0
  step(gs, { right: true })
  ok(gs.world.rook.c === 3 && gs.world.rook.r === 5,
    'rook: the world stride is TWO squares east on a held hold')
  ok(gs.world.light.c === 1 && gs.world.light.r === 3,
    'rook: the idle knight holds its square while the rook walks')
  ok(gs.events.some((e) => e.t === 'step' && e.piece === 'rook'),
    'rook: the step event names the piece')
}
{
  // The dormant law: an UNDEPLOYED rook is not hunted and not snapped — the
  // bishop walks straight past it to the knight (the slice-2 dynamics).
  const gs = makeGame({ seed: 1 })
  gs.world.rook.c = 6; gs.world.rook.r = 3 // Chebyshev 1 from the bishop's start
  drive(gs, () => ({}), 400)
  ok(gs.phase !== 'world' && gs.engaged === 'light',
    'dormant: the bishop ignores the rook beside it and snaps the knight instead')
  ok(gs.world.rook.c === 6 && gs.world.rook.r === 3,
    'dormant: the rook never moved — the pad was empty and the bot never toggles')
}
{
  // The deployed law: the dark side hunts the CLOSEST deployed light piece —
  // a rook parked beside the bishop diverts the chase, and its form rides
  // into the arena.
  const gs = makeGame({ seed: 1 })
  step(gs, { toggle: true }) // deploy + activate the rook
  gs.world.rook.c = 6; gs.world.rook.r = 3
  for (let i = 0; i < 400 && gs.phase === 'world'; i++) step(gs, {})
  ok(gs.phase === 'snap',
    'deployed: the bishop diverts to the closest deployed piece and snaps')
  ok(gs.engaged === 'rook', 'deployed: the rook is the engaged piece')
  for (let i = 0; i < SNAP_TICKS + 2; i++) step(gs, {})
  ok(gs.arena && gs.arena.light.form === 'rook',
    'arena: the engaged rook\u2019s form rides the duel')
}
{
  // Snap range: Chebyshev <= 1 — the rook's 2-stride can land ON the dark
  // square, and contact still fires (the old == 1 rule would miss it).
  const gs = makeGame({ seed: 1 })
  step(gs, { toggle: true })
  gs.world.rook.c = 5; gs.world.rook.r = 3
  gs.world.moveCd = 0
  step(gs, { right: true }) // (5,3) -> (7,3): ON the bishop's square
  ok(gs.phase === 'snap' && gs.engaged === 'rook',
    'snap: landing ON the dark square snaps — Chebyshev <= 1, not == 1')
}
{
  // Multi-adjacency: both light pieces adjacent — the knight strikes first
  // (checked first), a learnable law, never a coin.
  const gs = makeGame({ seed: 1 })
  step(gs, { toggle: true })
  step(gs, { toggle: true }) // rook deployed, knight active again
  gs.world.light.c = 6; gs.world.light.r = 4
  gs.world.rook.c = 7; gs.world.rook.r = 4
  gs.world.moveCd = 0
  step(gs, { up: true }) // knight (6,4) -> (6,3): adjacent to the bishop (7,3)
  ok(gs.phase === 'snap' && gs.engaged === 'light',
    'snap: multi-adjacency goes to the knight — checked first')
}
{
  // The arena stride: the rook fights the duel on its 2-cardinal contract —
  // E leaps TWO squares east, and a wall holds it (no L-jump fallback).
  const gs = makeGame({ seed: 1 })
  gs.phase = 'arena'
  gs.arena = {
    light: { c: 3, r: 2, side: 'light', form: 'rook', hp: HP, jump: null, jumpCd: 0, landedTick: -1, lastJump: null },
    dark: { ...ARENA_START.dark, side: 'dark', form: 'bishop', hp: HP, jump: null, jumpCd: 99, landedTick: -1, lastJump: null },
    clash: null,
    armed: true,
  }
  step(gs, { right: true })
  ok(gs.arena.light.jump && gs.arena.light.jump.tc === 5 && gs.arena.light.jump.tr === 2,
    'arena: the rook leaps TWO squares east — its contract, not the L-jump')
  gs.arena.light.c = 7; gs.arena.light.jump = null; gs.arena.light.jumpCd = 0
  gs.arena.dark.c = 0; gs.arena.dark.r = 5 // far corner: no clash interference
  step(gs, { right: true })
  ok(gs.arena.light.jump === null,
    'arena: the wall holds the rook — an out-of-bounds stride is no move')
}
{
  // The bot stays piece-blind: its pad never carries a toggle — the contract
  // (pure d-pad) and the slice-2 dynamics survive slice 3.
  const gs = makeGame({ seed: 3 })
  let sawToggle = false
  for (let i = 0; i < 600 && gs.phase !== 'won' && gs.phase !== 'over'; i++) {
    const pad = plan(gs)
    if (pad && pad.toggle) sawToggle = true
    step(gs, pad)
  }
  ok(!sawToggle && gs.world.rookDeployed === false,
    'bot: the attract mind never toggles — the rook stays dormant for the bot')
}
{
  // Determinism extends to slice 3: identical seed + pads (toggle included)
  // => identical hash streams, every tick.
  const run = () => {
    const gs = makeGame({ seed: 7 })
    const hashes = []
    const pads = [{}, { toggle: true }, { right: true }, { toggle: true }, { down: true }, {}]
    for (let i = 0; i < 120; i++) { step(gs, pads[(i / 20) | 0]); hashes.push(stateHash(gs)) }
    return hashes.join(',')
  }
  ok(run() === run(), 'determinism: seed + toggle pads reproduce the hash stream exactly')
}
{
  // The hash rides the rook: deploying it changes the hash (the state is
  // alive — a dormant rook is not the same state as a deployed one).
  const a = makeGame({ seed: 1 })
  const h0 = stateHash(a)
  step(a, { toggle: true })
  ok(stateHash(a) !== h0, 'hash: the toggle rides the hash — the deployed rook is a new state')
}

console.log(fail ? `autobattlecheck: ${pass} ok, ${fail} FAILURES` : `autobattlecheck: ${pass}/${pass} pins green`)
process.exit(fail ? 1 : 0)
