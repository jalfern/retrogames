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

import { surfacesAt, CFG } from './sim.js'

export const JUMP_DX = 34      // spiker jump trigger
export const PIT_PROBE = 14    // px ahead the pit probe looks
export const TORCH_LO = 56     // the arc's descent window …
export const TORCH_HI = 96     // … where the torch crosses spiker height
export const BONE_DODGE = 40   // slice 5: a predicted landing this close is on me
export const BODY_FLEE = 26    // slice 5: the colossus's body window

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
  let inWindow = false
  for (const s of gs.spikers) {
    if (!s.alive) continue
    // the level law: only what can touch you is a threat (the contact rule's
    // own 14 px window) — a ledge watch above the walkway is scenery to this pad
    if (Math.abs((s.y ?? CFG.GROUND_Y - 6) - k.y) >= 14) continue
    const dx = s.x - k.x
    if (dx <= -6 || dx >= 120) continue
    if (nearest === null || dx < nearest) nearest = dx
    if (dx >= TORCH_LO && dx <= TORCH_HI) inWindow = true
  }

  // Score: throw on the press edge only (gs.prev.b is the sim's own edge
  // memory), so a held window re-throws exactly when the last torch lands.
  if (inWindow && !gs.torch && k.onGround && !gs.prev.b) pad.b = true

  // Defend: a spiker inside the jump window, or open walkway ahead.
  const pitAhead = k.onGround && surfacesAt(gs, k.x + PIT_PROBE).length === 0
  if (k.onGround && ((nearest !== null && nearest <= JUMP_DX) || pitAhead)) {
    pad.up = true
  }
  return pad
}