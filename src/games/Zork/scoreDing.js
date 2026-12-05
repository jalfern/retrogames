// scoreDing — the Infocom chime law (#4886).
//
// Every original Infocom machine played its signature `ding!` the instant the
// score changed — the sound of the first egg, the first treasure, the grue-free
// dark. Our glass printed the status line changing and stayed silent: the
// trilogy carried no story audio at all (only the WATCH blips, #1638).
//
// The law mirrors how the original interpreter knew: it diffed the score the
// GAME wrote into the v3 status variables (ifvms io.js `v3_status` reads
// global #1 — proven against the shipped zork1.z3: GET EGG moves it 0→5, and
// the repaint lands `Score: 5` in the band). The diff must happen at the
// PROMPT boundary, not per emit: v3_status runs before every READ and the
// adapter emits the grid per keystroke — an append of "Score: 10" parses as a
// phantom 1 halfway through the digits. At the prompt the repaint is final.
//
// Silent cases (the original never chimed for these either):
//   • the first band of a session — nothing is known yet;
//   • a TURNS DECREASE — the score arriving with rewound time comes from
//     memory (RESTORE) or a reboot (RESTART), not from play;
//   • a score DECREASE — the sequels levy penalties (ZORK II takes ten for a
//     death), and the original interpreter chimed the GAIN, never the loss
//     (#4905: the trilogy law, proven on the shipped zork2.z3 where dying at
//     zero points was about to ring the bell AND print the wrapped word
//     "Score: 65526" — the fold to signed lives in GlkAdapter.js).

// The band the story paints: " Room   Score: N  Turns: M" (two spaces split).
// `Time:` mode (zorkless tales) has no Score token → null → the law declines.
export const scoreOfBand = (band) => {
  const m = /Score:\s*(-?\d+)/.exec(String(band || ''))
  return m ? Number(m[1]) : null
}

const turnsOfBand = (band) => {
  const m = /Turns:\s*(-?\d+)/.exec(String(band || ''))
  return m ? Number(m[1]) : null
}

export function createScoreDing() {
  let score = null   // last anchored score; null = nothing known yet
  let turns = null   // last anchored turn counter
  return {
    // Called once per PROMPT with the freshest status band. Returns true
    // exactly when the chime must sound.
    prompt(band) {
      const s = scoreOfBand(band)
      if (s === null) return false
      const t = turnsOfBand(band)
      if (score === null || (t !== null && turns !== null && t < turns)) {
        // first paint, or state arriving from memory — silent re-anchor
        score = s
        turns = t
        return false
      }
      const ding = s > score   // a GAIN rings; a penalty never does (#4905)
      score = s
      turns = t
      return ding
    },
    // A typed RESTART/RESTORE invalidates the anchor: whatever repaints next
    // comes from memory or a fresh machine, and chiming for a reload would lie
    // about what the player just earned.
    invalidate() { score = null; turns = null },
    peek: () => ({ score, turns }),
  }
}

// Harness mirror of the chime (same law as watchSfxLog in utils/watch.js):
// the DEV hook exposes this so a browser probe hears what the speaker played.
export const scoreSfxLog = []
export const logScoreDing = () => {
  scoreSfxLog.push({ at: Date.now() })
  if (scoreSfxLog.length > 50) scoreSfxLog.shift()
}
