// ARMOR OPTIONAL — planner.js · the autopilot.
// Deterministic: reads sim state only, returns one pad. It is the attract
// demo's driver AND the harness's no-hit bar (issue #7417: "A no-hit run is
// the attract demo's bar"). Defence first — jump spikers inside 34 px and
// pit lips 14 px ahead; score with the torch when a spiker sits in the
// arc's descent window (56–96 px out, where the falling torch crosses body
// height). Law 2 is obeyed: it never asks for a second torch while one flies.
// Level law (slice 3): it reacts only to spikers in its own contact band —
// the same 14 px window the sim's contact rule reads — so a ledge watch it
// cannot reach is no business of a ground runner's pad (no blind jumps).
// Slice 5: the keeper fight — the same vocabulary aimed at the colossus:
// flee a bone whose predicted landing sits on you (the arc is solved with
// the sim's own Euler integrator), flee the body, keep the torch window
// (the keeper's tall body is crossed inside the same 56–96 px band), throw
// on the press edge. The bar now spans the finale: twelve acts, zero hits,
// keeper included — the winnability proof grew a boss.
// Slice 11: the bound — a leaper in the air is a landing spot with a clock on
// it: flee it with the same pure-solution solver (the leaper's own gravity,
// Euler-exact against the sim), pit-sensed like the keeper's bones. The
// grounded coil is already the jump window's business through the level law.

import { surfacesAt, CFG, STAGE } from './sim.js'

export const JUMP_DX = 34      // spiker jump trigger
export const PIT_PROBE = 14    // px ahead the pit probe looks
export const TORCH_LO = 56     // the arc's descent window …
export const TORCH_HI = 96     // … where the torch crosses spiker height
export const BONE_DODGE = 40   // slice 5: a predicted landing this close is on me
export const BODY_FLEE = 26    // slice 5: the colossus's body window
export const LEAP_DODGE = 20   // slice 11: a bound's landing this close is on me

// Slice 11: the jump arc's windows where the knight rides inside a ledge
// watch's contact band. Precomputed once (the arc is fixed: JUMP_V, GRAV,
// WALK never change). Each window is an [lo, hi] x-offset pair; the hold
// law reads these to decide whether a leaper-triggered jump would cross a
// live watch's corridor.
const ARC_WATCH_X = (() => {
  const windows = []
  let vy = CFG.JUMP_V
  let y = CFG.GROUND_Y
  let lo = null
  for (let n = 1; n <= 50; n++) {
    vy += CFG.GRAV
    y += vy
    const xOff = n * CFG.WALK
    const inBand = STAGE.ledges.some((l) => Math.abs(l.y - y) < 14)
    if (inBand && lo === null) lo = xOff
    if (!inBand && lo !== null) {
      windows.push([lo, xOff])
      lo = null
    }
    // stop after landing (the arc is over)
    if (vy > 0 && y >= CFG.GROUND_Y) {
      if (lo !== null) windows.push([lo, xOff])
      break
    }
  }
  return windows
})()

// Does a jump from kx cross any live ledge watch's corridor? The arc's
// watch windows (precomputed above) give the x-offsets where the knight is
// at ledge height; we check if those absolute x-ranges overlap any watch's
// patrol band (extended by 10 px — the contact rule's own reach).
function arcCrossesLedge(gs, kx) {
  for (const [lo, hi] of ARC_WATCH_X) {
    const a = kx + lo
    const b = kx + hi
    for (const s of gs.spikers) {
      // live non-leaper watch (ledge watches have y; ground spikers don't)
      if (s.kind === 'leaper' || !s.alive || s.y === undefined) continue
      if (b > s.x0 - 10 && a < s.x1 + 10) return true
    }
  }
  return false
}

// The bone's landing spot, solved with the sim's OWN integrator (vy then
// y += vy — Euler-exact, so the prediction never lies about the arc).
function boneLanding(b) {
  let x = b.x
  let y = b.y
  let vy = b.vy
  for (let t = 0; t < 90; t++) {
    vy += CFG.BONE_G
    x += b.vx
    y += vy
    if (vy > 0 && y >= CFG.GROUND_Y) return x
  }
  return null
}

// Slice 11: the leaper's landing spot, solved with the sim's OWN integrator
// (the bone solver's shape, the leaper's gravity — Euler-exact, so the
// prediction never lies about the bound). The bound lands on an authored band
// end; this is where the arc says it will.
function leaperLanding(s) {
  let x = s.x
  let y = s.y
  let vy = s.vy
  const gy = CFG.GROUND_Y - 6
  for (let t = 0; t < 60; t++) {
    vy += CFG.LEAP_G
    x += s.vx
    y += vy
    if (vy > 0 && y >= gy) return x
  }
  return null
}

function planKeeper(gs) {
  const k = gs.k
  const kp = gs.keeper
  const pad = { left: false, right: true, up: false, b: false }
  if (!kp) return {}
  const dx = kp.x - k.x

  // 1. threats: bone landings + bones already falling onto him — the closest
  //    threat decides WHEN to flee; the keeper decides WHERE: bones are
  //    thrown BY the colossus, so away-from-it is the safe axis (fleeing a
  //    landing point can walk into the body). Bones fly through EVERY beat —
  //    including the transitions — so the dodge runs first.
  let threat = Infinity
  for (const b of gs.bones) {
    const land = boneLanding(b)
    if (land !== null) threat = Math.min(threat, Math.abs(land - k.x))
    // a bone descending onto him NOW — dodge at the fall, not the landing
    if (b.vy > 0 && b.y > k.y - 90 && b.y < k.y + 6 && Math.abs(b.x - k.x) < 26) {
      threat = Math.min(threat, Math.abs(b.x - k.x))
    }
  }
  const fleeBone = threat < BONE_DODGE
  const substantial = kp.state === 'pace' || kp.state === 'windup' || kp.state === 'recover'
  // 2. the body — substantial beats only (the transitions are beyond reach)
  const bodyClose = substantial && Math.abs(dx) < BODY_FLEE
  // flee or back off: away from the colossus, one direction, wall-sensed
  const dir = fleeBone || bodyClose ? (dx > 0 ? -1 : 1) : 0
  if (dir !== 0) {
    // wall sense: the sealed gate (west) and the far gate (east) are no exits
    let d = dir
    if (d < 0 && k.x - 18 < CFG.EXIT_X) d = 1
    if (d > 0 && k.x + 18 > CFG.STAGE_W - 8) d = -1
    pad.left = d < 0
    pad.right = d > 0
    return pad
  }
  // the transition beats (rise / break / revive / down): stand and watch —
  // the bones above are the whole threat there.
  if (!substantial) return {}

  // 3. the window: throw on the press edge only (law 2 — never a second
  //    torch while one flies; a held window re-throws when the hand frees).
  const adx = Math.abs(dx)
  if (adx >= TORCH_LO && adx <= TORCH_HI && !gs.torch && k.onGround && !gs.prev.b) pad.b = true

  // 4. keep the window: close when far, back off when too close — never a
  //    step toward a landing (the dodge rules own that ground).
  if (adx > TORCH_HI || adx < TORCH_LO) {
    const step = adx > TORCH_HI ? (dx > 0 ? 1 : -1) : (dx > 0 ? -1 : 1)
    if (!landingAhead(gs, k.x, step * 40)) { pad.left = step < 0; pad.right = step > 0 }
  }
  return pad
}

// Would a step of `reach` px walk onto a bone's landing spot?
function landingAhead(gs, x, reach) {
  for (const b of gs.bones) {
    const land = boneLanding(b)
    if (land === null) continue
    const ahead = reach > 0 ? land > x && land < x + reach : land < x && land > x + reach
    if (ahead) return true
  }
  return false
}

export function plan(gs) {
  const k = gs.k
  if (k.dead) return {}
  if (gs.phase === 'boss') return planKeeper(gs)
  if (gs.phase !== 'play') return {}
  const pad = { left: false, right: true, up: false, b: false }

  let nearest = null
  let nearestKind = null
  let nearestSt = null
  let inWindow = false
  let behindThreat = false
  for (const s of gs.spikers) {
    if (!s.alive) continue
    // the level law: only what can touch you is a threat (the contact rule's
    // own 14 px window) — a ledge watch above the walkway is scenery to this pad
    if (Math.abs((s.y ?? CFG.GROUND_Y - 6) - k.y) >= 14) continue
    const dx = s.x - k.x
    // Slice 11: a ground needle closing from behind punishes a hold. The
    // knight stands still for the coil and the needle walks into it — the
    // measured act-13 contact. A hold is only safe with a clear rear.
    if (dx < 0 && dx > -24 && s.kind !== 'leaper' && (s.dir ?? 1) > 0) behindThreat = true
    if (dx <= -6 || dx >= 120) continue
    if (nearest === null || dx < nearest) {
      nearest = dx
      nearestKind = s.kind ?? 'spiker'
      nearestSt = s.st ?? null
    }
    if (dx >= TORCH_LO && dx <= TORCH_HI) inWindow = true
  }

  // Slice 11: the bound — a leaper in the air is a landing spot with a clock
  // on it. Flee it: away from the landing, pit-sensed like the keeper's bones
  // (never flee a bound into the drop — when the only exit is the pit, the
  // jump defense and the level law own the repositioning). The grounded coil
  // is already the jump window's business through the scan above.
  if (k.onGround) {
    for (const s of gs.spikers) {
      if (s.kind !== 'leaper' || !s.alive) continue
      if (s.st !== 'leap' || s.vy <= 0) continue
      const land = leaperLanding(s)
      if (land === null || Math.abs(land - k.x) >= LEAP_DODGE) continue
      const d = land > k.x ? -1 : 1 // away from the landing spot
      if (surfacesAt(gs, k.x + d * PIT_PROBE).length === 0) continue
      pad.left = d < 0
      pad.right = d > 0
      return pad
    }
  }

  // Score: throw on the press edge only (gs.prev.b is the sim's own edge
  // memory), so a held window re-throws exactly when the last torch lands.
  if (inWindow && !gs.torch && k.onGround && !gs.prev.b) pad.b = true

  // Defend: a spiker inside the jump window, or open walkway ahead.
  const pitAhead = k.onGround && surfacesAt(gs, k.x + PIT_PROBE).length === 0
  if (k.onGround && ((nearest !== null && nearest <= JUMP_DX) || pitAhead)) {
    // Slice 11 — the level law extends to the bound's jump. A leaper's coil
    // (crouch) is a live grenade: it launches on its own clock mid-arc, so a
    // jump over a COILING bound meets the takeoff in the air (the measured
    // act-7 collision). The landing beat (recover) is the safe window — the
    // bound cannot launch for 68 ticks (recover + coil), longer than the
    // knight's whole 42-tick arc, so the jump always lands first. Hold for
    // anything else a bound does, and for any bound jump whose arc rides
    // through a live ledge watch's corridor (the watch is scenery to the
    // scan — the pad must not leap into it). BUT a hold is a fixed stance:
    // with a ground needle closing from behind it is a death stance (the
    // measured act-13 contact), so a closing rear cancels the hold and the
    // jump goes — airborne, the knight outruns the needle. The hold keeps
    // the hand: a scored throw (pad.b) survives the stance. A spiker-triggered
    // jump keeps the proven thread.
    if (!pitAhead && !behindThreat && nearestKind === 'leaper' &&
        (nearestSt !== 'recover' || arcCrossesLedge(gs, k.x))) {
      pad.left = false
      pad.right = false
      pad.up = false
      return pad
    }
    pad.up = true
  }
  return pad
}