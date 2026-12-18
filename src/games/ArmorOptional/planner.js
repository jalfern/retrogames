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
// Slice 11 also gave the planner a SECOND LOOK — the measured audit: a jump
// that lands the knight on a platform is re-run on clones of the live state
// before it commits, and a maneuver that measurably reaches the gate takes
// over the one that measurably dies. Deaths are repaired; survivors are never
// re-choreographed (the probe is on #7417).
//
// #8531 item 3 — the decision on "attract never shows the niche gifts":
// HIDDEN IS THE POINT, no authored beat. The attract demo IS the planner's
// no-hit proof run (README:90, seed 1), and the proof's law is that the
// march is byte-identical geometry — a ground-thrown torch can never reach
// the bell band, so the attract bar stays pure (README:516-518). An authored
// niche-breaking beat would have to deviate from the march, and the march IS
// the artifact: the niches stay secret in the reel the way they stay secret
// on the walk (armorcheck §39.4 proves the pinned march never breaks one —
// the contact band y≈94-122 vs the jump apex 132.7). The finding of a niche
// is a discovery for the player, not a beat for the screen; the settle glint
// (#8531 item 2) is the reveal when one falls in play.

import { surfacesAt, step, CFG, STAGE } from './sim.js'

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

// Slice 17: would a jump from kx ride its apex through a live shrike's
// corridor? The arc is solved with the sim's OWN integrator (the audit's
// mirror: vy += GRAV, then y += vy, x += WALK with the east drift) and each
// shrike is predicted with the sim's OWN four lines (band patrol + wheel) at
// every tick of the arc — Euler-exact, so the prediction never lies about the
// sky. The contact windows are the sim's own (<10 px, <14 px). The hold law
// reads this the way it reads arcCrossesLedge: a jump that would meet the
// shrike at apex height does not go. Pit jumps never ask (they are
// position-triggered and the hold law must not hold them) — the authored
// bands stay clear of the pit apex zones, and the bar measures it.
function jumpCrossesShrike(gs, kx) {
  let vy = CFG.JUMP_V
  let y = CFG.GROUND_Y
  let x = kx
  const sky = gs.spikers
    .filter((s) => s.kind === 'shrike' && s.alive)
    .map((s) => ({ x: s.x, x0: s.x0, x1: s.x1, dir: s.dir, wheel: s.wheel }))
  if (sky.length === 0) return false
  for (let t = 0; t < 50; t++) {
    vy += CFG.GRAV
    y += vy
    x += CFG.WALK
    for (const s of sky) {
      s.x += CFG.SHRIKE_VX * s.dir
      if (s.x <= s.x0) { s.x = s.x0; s.dir = 1 }
      if (s.x >= s.x1) { s.x = s.x1; s.dir = -1 }
      s.wheel += CFG.SHRIKE_WSTEP
      const sy = CFG.SHRIKE_Y + CFG.SHRIKE_WHEEL * Math.sin(s.wheel)
      if (Math.abs(s.x - x) < 10 && Math.abs(sy - y) < 14) return true
    }
    if (vy > 0 && y >= CFG.GROUND_Y) break // the arc is over — it landed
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

// ---- slice 11: the measured audit — the two-step planner law ----
// A jump whose arc lands the knight ON A PLATFORM hands him to the platform's
// residents (the ledge watch, the ground needle below) with no second look:
// the measured act-13/act-14 chain — pit-2 jump, forced S4 jump, platform-3
// landing, watch3's forced jump, the contact band. The audit is the second
// look, and it is MEASURED, not authored: at the landing decision the planner
// clones the live state (gs is plain data — structuredClone-safe, and the
// state hash mixes only named fields, so the audit's own bookkeeping is
// hash-invisible) and runs candidate maneuver programs through the REAL step()
// and the REAL planCore(). Audit-survives ⇒ real-run-survives, exact by
// construction — the clone IS the future, tick for tick.
// The law is conservative BY DESIGN: the default plan (C0) runs first, and a
// rescue is committed only when C0 would take a HIT or die inside the window.
// A zero-hit act can never trip it (the clone of a clean thread is clean), so
// every passing thread — the ×1.72/×1.78 rides, the walks under the platforms
// — is untouched by construction. C0 reaching the gate, or merely surviving
// the window, commits nothing either: the audit repairs deaths, it never
// re-choreographs survivors.
export const AUDIT_WINDOW = 220   // ticks of cloned future the audit measures
export const AUDIT_AHEAD = 60     // ticks of arc the trigger looks ahead

// The trigger: airborne, the Euler arc with the east drift (the air pad is
// always {right:true} — every defense rule reads the ground) crosses a
// PLATFORM top from above within AUDIT_AHEAD ticks. Mirrors the sim's own
// integrator (vy += GRAV, then y += vy) and its one-way landing rule (feet
// CROSS a top from above), so the trigger never lies about the arc.
function platformLandingAhead(gs) {
  const k = gs.k
  let vy = k.vy
  let y = k.y
  let x = k.x
  for (let t = 0; t < AUDIT_AHEAD; t++) {
    vy += CFG.GRAV
    x += CFG.WALK
    y += vy
    if (vy < 0) continue
    for (const top of surfacesAt(gs, x)) {
      if (top >= CFG.GROUND_Y) continue
      if (y - vy <= top + 0.001 && y >= top) return true
    }
    if (y >= CFG.GROUND_Y) return false     // the walkway: not the audit's business
    if (y > CFG.GROUND_Y + 24) return false // the pit: death, not a landing
  }
  return false
}

// The committed programs as DATA — the audit state must survive structuredClone
// and stay hash-invisible: plain fields, no closures. Both were measured at
// the four failing decision points before they were ported (the probe is on
// #7417): C6 waits the watch's crossing on the platform, then leaps east over
// the needle's band; C2 drifts west off the contact band and lets the plan
// re-thread from the walkway. Each hands the pad back to planCore the moment
// it is done — on the ground, where the plan owns the walk.
const AUDIT_HOLD = 16            // C6: ticks the knight waits on the platform
function auditPad(a, gs) {
  const k = gs.k
  if (a.st === 'done') return null
  if (a.c === 2) {
    if (k.onGround) { a.st = 'done'; return null }
    return { left: true }
  }
  if (a.st === 'air') {
    if (k.onGround) {
      if (k.y < CFG.GROUND_Y) { a.st = 'hold'; a.n = 0; return {} }
      a.st = 'done'; return null
    }
    return { right: true }
  }
  if (a.st === 'hold') {
    a.n++
    if (!k.onGround) { a.st = 'done'; return null } // fell off? shouldn't
    if (a.n > AUDIT_HOLD) { a.st = 'jump'; return { right: true, up: true } }
    return {}
  }
  if (a.st === 'jump') {
    if (k.onGround) { a.st = 'air2'; return { right: true } }
    return { right: true }
  }
  // air2 — descending after the watch jump
  if (k.onGround) { a.st = 'done'; return null }
  return { right: true }
}

// One candidate's cloned future: the program drives, planCore owns the
// handoff, the real step() decides. 'ok' = the gate (phase leaves play) with
// the ledger untouched; 'hit'/'dead' = the future the audit exists to avoid;
// 'window' = neither inside AUDIT_WINDOW — a rejection, never a commit.
function runCandidate(gs0, c) {
  const gs = structuredClone(gs0)
  const a = c === null ? null : { c, st: 'air', n: 0 }
  for (let t = 0; t < AUDIT_WINDOW; t++) {
    if (gs.phase === 'over') return 'dead'
    if (gs.phase !== 'play') return 'ok'
    const pad = (a === null ? null : auditPad(a, gs)) ?? planCore(gs)
    const before = gs.hitsTaken
    step(gs, pad)
    if (gs.hitsTaken > before) return 'hit'
    if (gs.k.dead) return 'dead'
  }
  return 'window'
}

// The audit itself: C0 (the default plan, cloned) first — ok or window means
// the knight is FINE and the law keeps its hands off. Only a hit or a death
// earns the escape programs, in measured order; the first survivor commits.
function auditAndCommit(gs) {
  const c0 = runCandidate(gs, null)
  if (c0 !== 'hit' && c0 !== 'dead') return
  for (const c of [6, 2]) {
    if (runCandidate(gs, c) === 'ok') {
      gs._audit = { c, st: 'air', n: 0 }
      return
    }
  }
  // every escape died too — the default plan runs on and meets its future;
  // the lock keeps this jump from re-auditing
}

export function plan(gs) {
  // Slice 11: the measured audit's layer. A committed program owns the pad
  // while it runs; it ends on the ground, where planCore takes the walk back.
  const k = gs.k
  if (gs.phase === 'play' && !k.dead && CFG.PLANNER_AUDIT !== false) {
    if (gs._audit) {
      const pad = auditPad(gs._audit, gs)
      if (pad === null) gs._audit = null
      else return pad
    } else if (k.onGround) {
      gs._auditLock = false       // the lock is per jump: landing releases it
    } else if (!gs._auditLock && platformLandingAhead(gs)) {
      gs._auditLock = true        // fire once per jump — any outcome locks
      auditAndCommit(gs)
      if (gs._audit) return auditPad(gs._audit, gs)
    }
  }
  return planCore(gs)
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

// Slice 18: the husk fight — the keeper's vocabulary minus the bones (the
// husk throws nothing), plus THE CHARGE LAW: the whole fight is one dodge.
// The husk denies the line — a straight charge sweeps the sealed yard and
// the only escape is the jump. The law is Euler-exact against the sim's own
// integrator (vy += GRAV, then y += vy): it forward-simulates the jump's arc
// against the husk's charge line and fires on the FIRST tick whose arc
// carries the knight over the body band through the ENTIRE overlap window —
// the shrike's hold law is the same prediction run backwards (there: a jump
// that rides through the corridor does not go; here: a jump that clears it
// does). The charge speed never changes (enrage tightens the telegraph and
// the window, never the kinematic), so one arc family proves every charge.
function huskChargeCleared(gs, kp) {
  const k = gs.k
  if (!k.onGround || k.dead) return false
  // the windup waits itself out first — the direction is solved at its end
  // (toward the knight's side, pure: the same comparison stepHusk uses)
  let windupLeft = 0
  if (kp.state === 'windup') {
    const wu = kp.hp <= CFG.HUSK_ENRAGE_HP ? CFG.HUSK_WINDUP_ENRAGED : CFG.HUSK_WINDUP
    windupLeft = Math.max(0, wu - kp.stateT)
  }
  const dir = kp.state === 'charge' ? kp.chargeDir : (k.x >= kp.x ? 1 : -1)
  let hx = kp.x
  let ky = k.y
  let kvy = CFG.JUMP_V
  let grounded = false
  for (let t = 0; t < 140; t++) {
    // the husk's line — it runs at constant speed to its wall stop; the stop
    // ends the charge (the slumped recover beyond it is out of the contact
    // set — the sim's own law, mirrored here)
    if (t >= windupLeft) {
      const wall = dir > 0 ? CFG.HUSK_WALL_E : CFG.HUSK_WALL_W
      const nx = hx + dir * CFG.HUSK_CHARGE
      if ((dir > 0 && nx >= wall) || (dir < 0 && nx <= wall)) return true
      hx = nx
    }
    // the knight's arc — the sim's own sum (vy += GRAV, then y += vy)
    if (!grounded) {
      kvy += CFG.GRAV
      ky += kvy
      if (ky >= CFG.GROUND_Y) { ky = CFG.GROUND_Y; kvy = 0; grounded = true }
    }
    // contact fails the arc: the charge is live only while it runs, and the
    // body band is the sim's own window (|k.y − (husk.y − 8)| < 22)
    if (t >= windupLeft && Math.abs(hx - k.x) < 12) {
      if (grounded) return false // landed with the charge still coming: caught
      if (Math.abs(ky - (CFG.GROUND_Y - 8)) < 22) return false
    }
  }
  return true
}

function planHusk(gs) {
  const k = gs.k
  const kp = gs.keeper
  const pad = { left: false, right: true, up: false, b: false }
  if (!kp) return {}
  const dx = kp.x - k.x

  // 1. THE CHARGE LAW — windup and charge: the jump or the hit. The law
  //    fires on the first tick whose arc clears the whole overlap; otherwise
  //    the knight holds his line (moving cannot help — the charge is solved
  //    toward him at the release, and the jump is edge-keyed: it fires once).
  //    The arc is PURE VERTICAL — the law's pad drops the march's default
  //    eastward walk: the sim predicts a constant-x knight, so the jump must
  //    be one (the drift once cost a hit per fight — the arc met the husk
  //    three px late on the descent).
  if (kp.state === 'windup' || kp.state === 'charge') {
    if (huskChargeCleared(gs, kp)) return { left: false, right: false, up: true, b: false }
    return {}
  }

  // 2. the body — the moving body only (the pace; the rise is beyond reach,
  //    the charge is the law's own, the slumped wall beat is spent)
  if (kp.state === 'pace' && Math.abs(dx) < BODY_FLEE) {
    let d = dx > 0 ? -1 : 1
    // wall sense: the sealed gate (west) and the far gate (east) are no exits
    if (d < 0 && k.x - 18 < CFG.EXIT_X) d = 1
    if (d > 0 && k.x + 18 > CFG.STAGE_W - 8) d = -1
    pad.left = d < 0
    pad.right = d > 0
    return pad
  }

  // 3. the transition (rise): stand and watch — the husk throws nothing
  if (kp.state !== 'pace' && kp.state !== 'recover') return {}

  // 4. the window: throw on the press edge only (law 2 — never a second
  //    torch while one flies), close when far, back off when too close —
  //    the husk has no bones, so there is no landing to sense
  const adx = Math.abs(dx)
  if (adx >= TORCH_LO && adx <= TORCH_HI && !gs.torch && k.onGround && !gs.prev.b) pad.b = true
  if (adx > TORCH_HI || adx < TORCH_LO) {
    const step = adx > TORCH_HI ? (dx > 0 ? 1 : -1) : (dx > 0 ? -1 : 1)
    pad.left = step < 0
    pad.right = step > 0
  }
  return pad
}

function planCore(gs) {
  const k = gs.k
  if (k.dead) return {}
  // slice 18: the kind picks the fight's vocabulary — the husk's is the
  // keeper's minus the bones, plus the charge law
  if (gs.phase === 'boss') return gs.keeper && gs.keeper.kind === 'husk' ? planHusk(gs) : planKeeper(gs)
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
    // Slice 17 — the sky joins the hold law. A jump whose apex rides through
    // a live shrike's corridor does not go (the arc is solved against the
    // shrike's own clock — Euler-exact, jumpCrossesShrike). The hold keeps
    // the hand (a scored throw survives the stance), the closing-rear law
    // still cancels it, and pit jumps never ask — the authored bands stay
    // clear of the pit apex zones (apex ≈ x 314.5 / 574.5, tier-invariant),
    // and the sixteen-act bar measures the whole sky against the march.
    const skyHold = !pitAhead && !behindThreat && jumpCrossesShrike(gs, k.x)
    if ((!pitAhead && !behindThreat && nearestKind === 'leaper' &&
        (nearestSt !== 'recover' || arcCrossesLedge(gs, k.x))) || skyHold) {
      pad.left = false
      pad.right = false
      pad.up = false
      return pad
    }
    pad.up = true
  }
  return pad
}