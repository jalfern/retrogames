// moment lab — the stomp chain (#9841). Standalone experiment page: no arcade
// code, no services, no telemetry. One moment (Super Mario Bros' stomp chain,
// 1985) played as four lines under neutral labels, plus a deterministic probe
// that measures missed actions and retries under one fixed input policy.
//
// The moment: flat ground, three patrolling enemies, task = stomp all three.
// Side contact is the only miss; a retry walks the player back to the start
// with stomp progress kept (the live game's retry loop). The chain — stomp,
// bounce, run, stomp — is the feel being compared.
//
// The four lines (mapping lives in the issue comment, never on the page):
//   line 1 — the existing version as baseline: the live game's own rules,
//            ported from src/games/SuperMario/index.jsx (variable arc with
//            hold-gravity, strict 12px stomp window, tap/jump bounce).
//   line 2 — "control": fixed arc (the jump is one predictable height, no
//            hold-float) plus an explicit dive tool (Down airborne = fast
//            descent). The player owns the descent.
//   line 3 — "forgiveness": the variable arc kept, plus a landing grace: when
//            the player lands on the ground within 20px of a live enemy's
//            centre, side contact with THAT enemy within the next 30 frames is
//            counted as a stomp instead of a bump — the "I almost had it" case
//            stops being punished. Rising side-clips (a bad arc), walk-ins from
//            far, and contact after the window still hurt.
//   line 4 — the hybrid (third option): baseline variable arc kept fixed,
//            plus the dive (from line 2) plus the landing grace (from line 3).
//            One idea from each; nothing else moved.
//
// Fixed timestep (FIXED_DT = 1000/60), deterministic sim: no randomness, no
// clocks in the sim. The probe runs the same step function headlessly.

const W = 760
const H = 240
const GROUND = 192

// --- ported physics constants (src/games/SuperMario/index.jsx) ---
const GRAVITY = 0.5
const GRAVITY_HOLD = 0.27
const JUMP_VEL = -7.7
const MAX_FALL = 9
const RUN_ACCEL = 0.14
const RUN_MAX = 3.3
const JUMP_HOLD = 16          // frames of held jump (the live game's autopilot hold)
const STOMP_WINDOW = 12       // live game: mario.vy > 0 && marioBottom - e.y < 12
const BOUNCE_JUMP = -6.5      // live game: keys.jump ? -6.5 : -4.5
const BOUNCE_TAP = -4.5
const ENEMY_SPEED = 0.6       // live game goomba: vx = ±0.6

// --- the experiment's own knobs ---
const DIVE_VEL = 7            // line 2/4: Down airborne = fast descent
const GRACE_DIST = 20         // line 3/4: landing within this of a head centres a grace
const GRACE_FRAMES = 30       // line 3/4: the grace lasts this long (half a second)
const PLAYER_W = 14
const PLAYER_H = 22
const ENEMY_W = 16
const ENEMY_H = 16
const START_X = 24
// one flat ground; each enemy patrols its own zone (they never meet)
const ZONES = [
  { x0: 64, x1: 288 },
  { x0: 320, x1: 544 },
  { x0: 576, x1: 736 },
]

const LINES = {
  1: { arc: 'variable', dive: false, grace: false },
  2: { arc: 'fixed', dive: true, grace: false },
  3: { arc: 'variable', dive: false, grace: true },
  4: { arc: 'variable', dive: true, grace: true },
}

const overlap = (a, b) =>
  a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y

// --- the scene -------------------------------------------------------------

function makeEnemy(zoneIndex, phase) {
  const z = ZONES[zoneIndex]
  const x0 = z.x0
  const x1 = z.x1 - ENEMY_W
  const span = x1 - x0
  const x = x0 + (((phase % span) + span) % span)
  return { x, y: GROUND - ENEMY_H, w: ENEMY_W, h: ENEMY_H, vx: ENEMY_SPEED, x0, x1, alive: true, squashT: 0, zone: zoneIndex }
}

function makeSim(line, phaseSeed) {
  const phase = phaseSeed || 0
  return {
    line,
    player: { x: START_X, y: GROUND - PLAYER_H, w: PLAYER_W, h: PLAYER_H, vx: 0, vy: 0, onGround: true, jumpT: 0, holding: false, latch: false, diving: false },
    enemies: [makeEnemy(0, phase), makeEnemy(1, phase + 37), makeEnemy(2, phase + 91)],
    stomps: 0,
    misses: 0,
    attempts: 1,
    graceEnemy: null,
    graceT: 0,
    done: false,        // success: three stomps
    capped: false,      // probe gave up after the attempt cap
    flash: 0,
  }
}

function resetAttempt(sim) {
  const p = sim.player
  p.x = START_X
  p.y = GROUND - PLAYER_H
  p.vx = 0
  p.vy = 0
  p.onGround = true
  p.jumpT = 0
  p.holding = false
  p.latch = false
  p.diving = false
  sim.graceEnemy = null
  sim.graceT = 0
  // stomp progress persists across a retry — the live game's retry loop keeps
  // the level state; only the player walks back to the start.
}

// One fixed step. Returns 'success' | 'miss' | null.
function stepSim(sim, input) {
  if (sim.done || sim.capped) return null
  const L = LINES[sim.line]
  const p = sim.player
  if (sim.graceT > 0) sim.graceT--

  // horizontal: accelerate toward the input, coast to a stop otherwise
  if (input.left) p.vx = Math.max(p.vx - RUN_ACCEL, -RUN_MAX)
  else if (input.right) p.vx = Math.min(p.vx + RUN_ACCEL, RUN_MAX)
  else if (p.vx > 0) p.vx = Math.max(0, p.vx - RUN_ACCEL)
  else if (p.vx < 0) p.vx = Math.min(0, p.vx + RUN_ACCEL)
  p.x += p.vx
  if (p.x < 0) { p.x = 0; p.vx = 0 }
  if (p.x + p.w > W) { p.x = W - p.w; p.vx = 0 }

  // jump: one takeoff per held press (the live game's latch)
  if (input.jump && p.onGround && !p.latch) {
    p.vy = JUMP_VEL - Math.abs(p.vx) * 0.18
    p.onGround = false
    p.jumpT = 0
    p.latch = true
    p.holding = true
  }
  if (!input.jump) { p.latch = false; p.holding = false }

  // dive (lines 2/4 only): an explicit descent tool
  if (L.dive && input.down && !p.onGround && !p.diving && p.vy > -1) {
    p.vy = DIVE_VEL
    p.diving = true
  }
  if (p.onGround) p.diving = false

  // gravity: the variable arc floats while the jump is held and rising
  const floating = L.arc === 'variable' && p.holding && p.vy < 0 && p.jumpT < JUMP_HOLD
  p.vy = Math.min(p.vy + (floating ? GRAVITY_HOLD : GRAVITY), MAX_FALL)
  p.jumpT++
  p.y += p.vy

  // ground: flat, from above only
  p.onGround = false
  if (p.vy >= 0 && p.y + p.h >= GROUND && p.y + p.h <= GROUND + 14) {
    p.y = GROUND - p.h
    p.vy = 0
    p.onGround = true
    // landing grace (lines 3/4): landing close to a live enemy's centre arms
    // the grace for it — the next side contact with THAT enemy within the
    // window counts as a stomp. The "I almost had it" case.
    if (L.grace) {
      const pc = p.x + p.w / 2
      for (const e of sim.enemies) {
        if (!e.alive) continue
        if (Math.abs(pc - (e.x + e.w / 2)) <= GRACE_DIST) {
          sim.graceEnemy = e
          sim.graceT = GRACE_FRAMES
          break
        }
      }
    }
  }

  // enemies: patrol, then contact
  for (const e of sim.enemies) {
    if (e.squashT > 0) { e.squashT--; continue }
    if (!e.alive) continue
    e.x += e.vx
    if (e.x <= e.x0) { e.x = e.x0; e.vx = ENEMY_SPEED }
    if (e.x + e.w >= e.x1) { e.x = e.x1 - e.w; e.vx = -ENEMY_SPEED }
    if (!overlap(p, e)) continue

    const stomping = p.vy > 0 && p.y + p.h - e.y < STOMP_WINDOW
    if (stomping) {
      e.alive = false
      e.squashT = 24
      sim.stomps++
      p.vy = input.jump ? BOUNCE_JUMP : BOUNCE_TAP
      p.diving = false
      if (sim.stomps >= 3) { sim.done = true; sim.flash = 90 }
      continue
    }
    // the landing grace (lines 3/4): side contact with the enemy whose landing
    // armed the grace, inside the window, counts as a stomp instead of a bump.
    // Calibration note: a widened stomp window would be dead code — max fall
    // speed 9 means first head contact always penetrates ≤9px, inside the
    // baseline's 12px window — so forgiveness lives here. Contacts with other
    // enemies, or after the window, still hurt.
    if (L.grace && sim.graceT > 0 && sim.graceEnemy === e) {
      p.x = e.x + e.w / 2 - p.w / 2
      p.y = e.y - p.h
      p.vy = input.jump ? BOUNCE_JUMP : BOUNCE_TAP
      p.diving = false
      e.alive = false
      e.squashT = 24
      sim.stomps++
      if (sim.stomps >= 3) { sim.done = true; sim.flash = 90 }
      continue
    }
    // side contact is a miss
    sim.lastMiss = {
      vy: p.vy, onGround: p.onGround,
      dx: Math.abs(p.x + p.w / 2 - (e.x + e.w / 2)),
      feetBelowHead: p.y + p.h - e.y,
      enemyVx: e.vx, zone: e.zone,
      graceT: sim.graceT, graceEnemy: sim.graceEnemy,
    }
    sim.misses++
    sim.attempts++
    resetAttempt(sim)
    return 'miss'
  }
  return null
}

// --- the probe ---------------------------------------------------------------
// One fixed input policy plays every line: run right, jump when the next live
// enemy front is within the band [PROBE_DMIN, PROBE_D + offset], hold the jump
// PROBE_HOLD frames, never dive, never look back, never branch on the line.
// Tuned once on the baseline (line 1); the offsets probe the timing window
// around that tune. Deterministic: the enemy phase varies per trial by a fixed
// stride and the offset cycles — same numbers every run, on any machine.
//
// Protocol: each trial is a fixed 20-second window (1200 steps). A miss resets
// the player to the start with stomp progress kept (the live game's retry
// loop). Reported per line: stomps, missed actions, retries — and misses per
// stomp, the observable measure. No completion requirement: the measure is how
// often identical play turns into a miss, not whether the chain finishes.

const PROBE_DMIN = 40          // band: do not jump when closer than this (committed)
const PROBE_D = 140            // band: jump when the enemy front is within this
const PROBE_HOLD = 12          // frames of held jump per takeoff
const PROBE_OFFSETS = [-3, -1.5, 0, 1.5, 3]
const PROBE_TRIALS = 30
const PROBE_WINDOW = 1200      // 20 s at 60 fps

function probePolicy(sim, offset) {
  const p = sim.player
  const input = { left: false, right: true, jump: false, down: false }
  if (sim.probeHold > 0) { input.jump = true; sim.probeHold-- }
  if (p.onGround && !p.latch) {
    const front = p.x + p.w
    let hazard = Infinity
    for (const e of sim.enemies) {
      if (!e.alive) continue
      if (e.x + e.w > front) hazard = Math.min(hazard, e.x - front)
    }
    if (hazard >= PROBE_DMIN && hazard <= PROBE_D + offset) sim.probeHold = PROBE_HOLD
  }
  return input
}

function runProbeLine(line) {
  const out = { line, stomps: 0, misses: 0, attempts: 0, perOffsetMiss: [0, 0, 0, 0, 0], perOffsetStomp: [0, 0, 0, 0, 0] }
  for (let t = 0; t < PROBE_TRIALS; t++) {
    const oi = t % PROBE_OFFSETS.length
    const sim = makeSim(line, t * 53)
    sim.probeHold = 0
    for (let step = 0; step < PROBE_WINDOW; step++) {
      stepSim(sim, probePolicy(sim, PROBE_OFFSETS[oi]))
    }
    out.stomps += sim.stomps
    out.misses += sim.misses
    out.attempts += sim.attempts
    out.perOffsetMiss[oi] += sim.misses
    out.perOffsetStomp[oi] += sim.stomps
  }
  return out
}

function runProbe() {
  return [1, 2, 3, 4].map(runProbeLine)
}

// --- exports: ESM for Node (calibration) and the page's module script; the
// window global lets a headless check reach the sim from the served page. ---
if (typeof window !== 'undefined') {
  window.__momentLab = { makeSim, stepSim, runProbe, LINES, PROBE_D, PROBE_HOLD }
}

export {
  makeSim, stepSim, runProbe, runProbeLine, probePolicy, LINES,
  PROBE_DMIN, PROBE_D, PROBE_HOLD, PROBE_OFFSETS, PROBE_TRIALS, PROBE_WINDOW, W, H, GROUND,
}