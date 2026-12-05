// roomFlash — the status-band flash law (#4889 item 3).
//
// The original machine's status line was not wallpaper: when the player crossed
// a room boundary, the band acknowledged it — a hard reverse-video blink, the
// terminal's own gesture for "this line is new". Our glass repainted the band
// per READ (proven in zorkstatuscheck) and stayed silent about the one column
// that matters mid-game: the room name. The band now answers a room change the
// same way the chime answers a score change — at the PROMPT boundary, where the
// repaint is final.
//
// The law diffS the ROOM column only. The band the story paints is
// " <shortname><padding>Score: N  Turns: M" (ifvms io.js `v3_status`: room at
// column 0, right-hand side at the computed margin; zorkless tales carry
// "Time: H:MM AM/PM" instead). Score and turns changing IN PLACE are the
// chime's business, not the band's — a quiet turn earns no blink.
//
// Silent cases (mirroring scoreDing.js):
//   • the first band of a session — nothing is known yet; silent re-anchor;
//   • a band with no Score:/Time: token at all — unreadable, declined, and the
//     anchor is NOT moved (a garbage paint must not erase what we know);
//   • after RESTART/RESTORE — the room arriving with a reload comes from
//     memory, and blinking for it would lie about where the player just walked.

// The room column of a finished band, or null when the band carries no
// right-hand token to split on (or the room itself is blank).
export const roomOfBand = (band) => {
  const s = String(band || '')
  const i = s.search(/(?:Score|Time):/)
  if (i < 0) return null
  const room = s.slice(0, i).replace(/^\s+/, '').replace(/\s+$/, '')
  return room || null
}

export function createRoomFlash() {
  let room = null // last anchored room; null = nothing known yet
  return {
    // Called once per PROMPT with the freshest status band. Returns true
    // exactly when the band must flash: the room changed on this turn.
    prompt(band) {
      const r = roomOfBand(band)
      if (r === null) return false // unreadable band — decline, keep the anchor
      if (room === null) {
        room = r // first paint — silent re-anchor
        return false
      }
      const flash = r !== room
      room = r
      return flash
    },
    // A typed RESTART/RESTORE invalidates the anchor: whatever repaints next
    // comes from memory, not from the player's boots.
    invalidate() { room = null },
    peek: () => ({ room }),
  }
}

// Harness mirror of the flash (same pattern as scoreSfxLog): the DEV hook
// exposes this so a browser probe sees what the band did, in firing order.
export const roomFlashLog = []
export const logRoomFlash = () => {
  roomFlashLog.push({ at: Date.now() })
  if (roomFlashLog.length > 50) roomFlashLog.shift()
}
