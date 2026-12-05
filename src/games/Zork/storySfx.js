// storySfx — the soundscape laws beyond the chime (#4889 item 1).
//
// The original Infocom machines were silent storytellers, but the trilogy's
// prose had texture the glass never answered: the hollow voice that says
// "Fool.", the trap door that crashes shut, the warning that rises every turn
// you linger in the dark. scoreDing.js (#4886) proved the pattern — a LAW that
// listens to what the story itself wrote and answers at the prompt boundary,
// synthesized, no assets. This module is the same pattern for the story's own
// words: pure, Node-importable, driven against the shipped ROM by
// zorkstatuscheck.
//
// Two kinds of law, because the prose comes in two kinds:
//   • transient — a ONE-SHOT event ("A hollow voice says 'Fool.'", a crash).
//     It answers every time the story says it, twice or twice hundred.
//   • steady — a STATE the story repeats while it holds ("It is pitch black.
//     You are likely to be eaten by a grue." prints EVERY turn in the dark).
//     It answers on ARRIVAL — the turn the warning first appears — and stays
//     silent while the state persists, so a player who lingers in the dark
//     hears the dread once, not every keystroke. Leaving and re-entering the
//     dark is a new arrival: the law answers again.
//
// Like the chime, the decision happens at the PROMPT boundary with the whole
// reply in hand: per-emit parsing would hear "eaten by a grue" halfway through
// a line the machine is still printing.
//
// Every voice is synthesized in index.jsx (audioController) — this module
// decides WHEN, never HOW.

// The signatures, in firing order. Each names prose the shipped tales actually
// print — zorkstatuscheck drives the real ROM and proves each one.
export const STORY_SFX_LAWS = [
  // "The trap door crashes shut, and you hear someone barring it." (Zork I,
  // the cellar trap door) — a wooden crash with a thud underneath.
  { id: 'crash', test: /trap door crashes shut/i, steady: false },
  // "It is pitch black. You are likely to be eaten by a grue." — the standard
  // Infocom darkness warning, present in all three tales. Rising dread: two
  // low voices a breath apart, creeping up a minor second's beating.
  { id: 'grue', test: /eaten by a grue/i, steady: true },
  // "A hollow voice says \"Fool.\"" — the refused-teleport answer (plugh,
  // xyzzy and their cousins), an open hollow fifth, slow and breathy.
  { id: 'hollow', test: /a hollow voice says/i, steady: false },
]

export function createStorySfx() {
  // Steady laws that matched the PREVIOUS prompt's reply. A steady law fires
  // on arrival only: it matched last turn and matches again this turn → the
  // state persists → silence. Transient laws ignore this anchor entirely.
  let prevSteady = new Set()
  return {
    // Called once per PROMPT with the reply that just finished printing.
    // Returns the ids of the laws that must sound, in firing order.
    prompt(reply) {
      const text = String(reply || '')
      const fired = []
      const nowSteady = new Set()
      for (const law of STORY_SFX_LAWS) {
        if (!law.test.test(text)) continue
        if (law.steady) {
          nowSteady.add(law.id)
          if (prevSteady.has(law.id)) continue // steady state — already answered
        }
        fired.push(law.id)
      }
      prevSteady = nowSteady
      return fired
    },
    // A typed RESTART/RESTORE re-anchors like the chime's: the reply that
    // follows comes from memory or a fresh machine, and a law crediting the
    // player for a state they did not just walk into would lie.
    invalidate() { prevSteady = new Set() },
    peek: () => ({ steady: [...prevSteady] }),
  }
}

// Harness mirror of the law's voice (same pattern as scoreSfxLog): the DEV hook
// exposes this so a browser probe hears which id the speaker was asked to play.
export const storySfxLog = []
export const logStorySfx = (id) => {
  storySfxLog.push({ id, at: Date.now() })
  if (storySfxLog.length > 50) storySfxLog.shift()
}
