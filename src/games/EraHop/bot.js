// ERA HOP attract autopilot — the brain erahopcheck graduates. It flies the
// torus the way a good player does: hunt the nearest HORNET with a lead,
// fire when the nose is on, break away from a diving stinger, and when the
// CHRONO RING opens, run for it. A pure function of the sim state — no DOM,
// no randomness of its own (the pad stream is what it is).

import { W, H, ERAS, wrap, wrapDelta, torusDist } from './sim.js'

const TAU = Math.PI * 2

// Where the hornet will be when the bolt arrives (simple lead, capped).
function leadPoint(gs, ship, h, boltSpeed) {
  const d = torusDist(ship.x, ship.y, h.x, h.y)
  const t = Math.min(d / boltSpeed, 40)
  return { x: wrap(h.x + h.vx * t, W), y: wrap(h.y + h.vy * t, H) }
}

// One brain, any airframe (#7476 item 8): `ship` is the craft this pad flies —
// the player by default, the duel rival when the CPU drives it. A pure
// function of the sim state, so a duel replays from seed + both pad streams.
export function plan(gs, ship = gs.player) {
  const pad = { up: false, down: false, left: false, right: false, a: false }
  const p = ship
  if (gs.end || !p.alive || p.respawnIn > 0) return pad
  const era = ERAS[gs.era]

  let threat = null
  let nearest = null
  let nearestD = Infinity
  for (const h of gs.hornets) {
    const d = torusDist(p.x, p.y, h.x, h.y)
    // A diver inside 40px — or an orbiter whose cadence (t counts to
    // 100 + (id % 7) * 14, readable right off the state) says it is about to
    // dive close enough to matter: break away before the stinger lands. A
    // charger inside 55px is the same story (#7476 item 1): its straight line
    // is locked, so the only dodge is to not be on it.
    const diveAt = 100 + (h.id % 7) * 14
    const imminent = h.state === 'orbit' && h.t > diveAt - 10 && d < 55
    if ((h.state === 'dive' && d < 40) || (h.state === 'charge' && d < 55) || imminent) {
      if (!threat || d < threat.d) threat = { h, d }
    }
    if (d < nearestD) { nearestD = d; nearest = { h, d } }
  }

  // Pick a target: the ring when it is open (either hop of the ladder), else
  // the lead point of the nearest hornet, else patrol the middle of the field.
  let tx, ty
  if (gs.ring) {
    tx = gs.ring.x
    ty = gs.ring.y
  } else if (nearest) {
    const aim = leadPoint(gs, p, nearest.h, era.boltSpeed)
    tx = aim.x
    ty = aim.y
  } else {
    tx = W / 2
    ty = H / 2
  }

  // A diving stinger inside 34px overrides everything: break away.
  if (threat) {
    const dx = wrapDelta(p.x - threat.h.x, W)
    const dy = wrapDelta(p.y - threat.h.y, H)
    tx = wrap(p.x + dx * 4, W)
    ty = wrap(p.y + dy * 4, H)
  }

  // 8-way digital steering with a deadzone so the bot does not jitter.
  const dx = wrapDelta(tx - p.x, W)
  const dy = wrapDelta(ty - p.y, H)
  const dead = 6
  if (dy < -dead) pad.up = true
  else if (dy > dead) pad.down = true
  if (dx < -dead) pad.left = true
  else if (dx > dead) pad.right = true

  // Fire when the nose is on the nearest hornet's lead point.
  if (nearest && nearestD < 150) {
    const aim = leadPoint(gs, p, nearest.h, era.boltSpeed)
    const want = Math.atan2(wrapDelta(aim.y - p.y, H), wrapDelta(aim.x - p.x, W))
    let diff = want - p.heading
    while (diff > Math.PI) diff -= TAU
    while (diff < -Math.PI) diff += TAU
    if (Math.abs(diff) < 0.3) pad.a = true
  }
  return pad
}