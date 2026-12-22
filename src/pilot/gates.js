// Arcade OS pilot — the pure mapping gates (#9840). No DOM, no React:
// Node-checkable (scripts/pilotcheck.mjs) and shared by the surfaces.

// Direction codes the key games already read (the existing path).
export const DIR_CODES = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' }

// The 4-way gate: dominant axis with a 1.25 hysteresis ratio, null inside the
// gate (release). ONE axis at a time — never a diagonal (Pac-Man's proof:
// buffered turns without unwanted diagonals). At exact 45° both ratios tie
// and the gate returns null — the diagonal is the one thing it refuses.
export function dirFromVec(dx, dy) {
  const ax = Math.abs(dx), ay = Math.abs(dy)
  if (ax > ay * 1.25) return dx > 0 ? 'right' : 'left'
  if (ay > ax * 1.25) return dy > 0 ? 'down' : 'up'
  return null
}

// Ribbon quadrant zones for key games: x and y are INDEPENDENT (Double Dragon
// climbs diagonally — both booleans held at once is the native path).
export function zonesFromVec(dx, dy) {
  const z = []
  if (dx < -0.33) z.push('left')
  else if (dx > 0.33) z.push('right')
  if (dy < -0.5) z.push('up')
  else if (dy > 0.5) z.push('down')
  return z
}
