/**
 * deathFx — the death beat's law (#4966 item 2).
 *
 * QA played ZORK III as a newcomer and died to a grue: "**** You have died ****"
 * was the same ink as every other line and scrolled off under the resurrection
 * prose at once. The driven ROMs (all three tales) print exactly two banners —
 * `****  You have died  ****` per death, and `*** Game session ended ***` when
 * the third quick death closes the story (proven on zork3.z3: s, then roam in
 * the dark). This module decides WHEN the glass reacts; index.jsx decides how
 * it looks (one ink family per phosphor) and fires a full-screen wash.
 *
 * Pure and stateless like roomFlash/storySfx: every chunk the story prints is
 * offered to deathIds(), which returns the ids answered — 'death' per dying
 * banner, 'end' for the session close. It must NOT answer bare prose: "dead
 * end", "at the end of the road", a room named Gallery that ends — only the
 * starred banners count, so the law keys the asterisks, not the words.
 */

export const DEATH_BANNER = /\*+\s*You have died\s*\*+/i
export const SESSION_END = /\*+\s*Game session ended\s*\*+/i

/** Ids this printed chunk answers, in law order (end reads last on screen). */
export function deathIds(text) {
  const ids = []
  if (DEATH_BANNER.test(text)) ids.push('death')
  if (SESSION_END.test(text)) ids.push('end')
  return ids
}

/** True when a transcript line must be painted as the death beat. */
export function isDeathLine(line) {
  return deathIds(line).length > 0
}

// Harness mirror of the beat (same pattern as roomFlashLog/scoreSfxLog): the
// DEV hook exposes this so a browser probe sees what the glass did, in order.
export const deathFxLog = []
export const logDeathFx = (id) => {
  deathFxLog.push({ id, at: Date.now() })
  if (deathFxLog.length > 50) deathFxLog.shift()
}
