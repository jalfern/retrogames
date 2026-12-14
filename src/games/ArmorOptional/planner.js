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

import { surfacesAt, CFG } from './sim.js'

export const JUMP_DX = 34      // spiker jump trigger
export const PIT_PROBE = 14    // px ahead the pit probe looks
export const TORCH_LO = 56     // the arc's descent window …
export const TORCH_HI = 96     // … where the torch crosses spiker height

export function plan(gs) {
  const k = gs.k
  if (gs.phase !== 'play' || k.dead) return {}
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