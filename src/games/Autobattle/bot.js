// THE AUTOBATTLE — the attract autopilot for the LIGHT knight (#7427). The
// bot IS the win proof: autobattlecheck plays the seeds from the first tick
// and the light knight must possess the dark one (slice 2: the dark bishop).
// One policy, no randomness — and it is piece-blind on purpose: the light
// knight's own movement is the L-jump whatever the dark side fields.
//   world — walk the greedy compass toward the dark piece;
//   arena — commit the engagement when the dark piece is grounded a knight-
//   jump away (landing on it is the momentum law's first strike), else jump
//   the in-bounds offset that lands closest.
// The pad it returns is what a very good player's thumb would hold.

import { WORLD, ARENA, KNIGHT_OFFSETS, DIR_OFFSET, greedyStep } from './sim.js'

// offset -> direction hold: the inverse of the DIR_OFFSET bijection.
const OFFSET_DIR = {}
for (const [k, v] of Object.entries(DIR_OFFSET)) OFFSET_DIR[v.join(',')] = k

const dirPad = (dx, dy) => ({ left: dx < 0, right: dx > 0, up: dy < 0, down: dy > 0 })

const padForOffset = (oc, or) => {
  const hold = OFFSET_DIR[`${oc},${or}`]
  if (!hold) return {}
  const [dx, dy] = hold.split(',').map(Number)
  return dirPad(dx, dy)
}

const isKnightOffset = (dc, dr) => KNIGHT_OFFSETS.some(([oc, or]) => oc === dc && or === dr)

export function plan(gs) {
  if (gs.phase === 'world') {
    const w = gs.world
    const st = greedyStep(WORLD, w.light.c, w.light.r, w.dark.c, w.dark.r)
    return st ? dirPad(st.c - w.light.c, st.r - w.light.r) : {}
  }
  if (gs.phase !== 'arena') return {}
  const a = gs.arena
  const L = a.light, D = a.dark
  if (L.jump || L.jumpCd > 0) return {}
  // Commit: the dark knight grounded and a knight-jump away.
  if (!D.jump) {
    const dc = D.c - L.c, dr = D.r - L.r
    if (isKnightOffset(dc, dr)) return padForOffset(dc, dr)
  }
  // Approach: the in-bounds offset that lands closest to the dark knight;
  // ties go to KNIGHT_OFFSETS order.
  let best = null
  let bestD = Infinity
  for (const [oc, or] of KNIGHT_OFFSETS) {
    const tc = L.c + oc, tr = L.r + or
    if (tc < 0 || tc >= ARENA.cols || tr < 0 || tr >= ARENA.rows) continue
    const d = (tc - D.c) * (tc - D.c) + (tr - D.r) * (tr - D.r)
    if (d < bestD) { bestD = d; best = [oc, or] }
  }
  return best ? padForOffset(best[0], best[1]) : {}
}
