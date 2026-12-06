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
// Every voice is synthesized (audioController) in voices.js (#4946) — this
// module decides WHEN, never HOW.

// The status band carries the story's own word for where you are, in the room
// column — rooms, not prose, are what the room-keyed ambience laws below
// answer. The parser is the one the room-flash uses (#4889 item 3): ONE
// reading of the band, so the blink, the laws and the checks cannot drift.
import { roomOfBand } from './roomFlash.js'

// The signatures, in firing order. Each names prose the shipped tales actually
// print — zorkstatuscheck drives the real ROM and proves each one. A `test`
// law answers the reply's words; a `room` law answers the BAND's room column
// (#4933 — "a per-room ambient law, not a prose law").
// A steady law fires on ARRIVAL — the turn the prose first appears — and stays
// silent while the state persists; `key` (optional) anchors the steady state
// on more than the law's own id, so two states of the same kind (the red / blue
// / white mist rooms) each answer once. Leaving the state and walking back in
// is a new arrival: the law answers again.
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
  // "You are inside a huge crystalline sphere filled with thin <colour> mist."
  // — the afterlife of ZORK II (#4911): death drops you into the Room of Red
  // Mist, and the mist colour-shifts as you walk west — red → blue → white.
  // The key is the mist colour, so each new room answers on arrival (the
  // hollow voice's semantics, one room at a time) and a re-look in the same
  // room stays silent.
  { id: 'mist', test: /crystalline sphere filled with thin (\w+) mist/i, steady: true, key: m => m[1].toLowerCase() },
  // "Cellar" — ZORK I's dark under-house (band room column proven on the shipped
  // zork1.z3 by the grue law's eight-command drop). The gap asked for this by
  // name (#4933): "the droplet-hum of the cellar … want[s] a per-room ambient
  // law, not a prose law" — the room answers on arrival, whatever the prose
  // says, and the room keeps its name even pitch black. The key is the room, so
  // leaving Cellar and dropping back in is a new arrival while every look,
  // move and curse in the same dark stays silent.
  { id: 'drip', room: /^cellar$/i, steady: true, key: m => m[0] },
  // "Land of Shadow" — ZORK III's nemesis lands (#4941). The score mystery of
  // the sequels lives here (the trilogy's first +1 on the shipped zork3.z3 rides
  // the random figure-appearance event, proven by three seeded walks — a random
  // event cannot ride a route, so the LAW answers the ROOM instead): the band's
  // room column names Land of Shadow every visit, and the hush arrives with it,
  // silent while the shadows hold, a new arrival on return. Five commands from
  // the first prompt reach it (`take lamp, turn on lamp, s, w, sw` — pinned on
  // the shipped ROM in zorkstatuscheck); when the figure does show, the chime
  // law (#4886, title-agnostic) rings the point with it.
  { id: 'shadow', room: /^land of shadow$/i, steady: true, key: m => m[0] },
  // "The Troll Room" — ZORK I's first fight (#4954). Twelve commands from the
  // first prompt reach it on the shipped zork1.z3 (s, e, open window, enter
  // window, w, move rug, open trap door, open case, take lamp, turn on lamp,
  // d, n — pinned in zorkstatuscheck), and while the troll holds the room its
  // own line is in the reply: "A nasty-looking troll, brandishing a bloody
  // axe, blocks all passages out of the room." prints at arrival, at every
  // look and at every short-form re-entry. The `also` gate keeps the breath
  // honest: the room answers only while its occupant's line is being printed,
  // so a room whose prose no longer names the living troll stays quiet.
  { id: 'troll', room: /^the troll room$/i, also: /nasty-looking troll|troll[^.\n]*\b(blocks|is here)\b/i, steady: true, key: m => m[0] },
  // "It's curtains for the troll as your sword removes his head." — ZORK I's
  // first fight, ENDED (#4990). #4961 proved the prefix drivable (the sword
  // above the trophy case, then the lamp chain down to the Troll Room) and
  // said the victory moment "awaits its law": this is it. The ROM ends the
  // troll on either of two routes, and the driven run of 2026-12-05 proved
  // both: a bright stroke ("It's curtains for the troll as your sword
  // removes his head.") or a knockout that finishes ("The troll is knocked
  // out! … He dies."). What BOTH prints, the turn the troll falls, is the
  // fog line — "Almost as soon as the troll breathes his last breath, a
  // cloud of sinister black fog envelops him…" — so the law keys on the
  // formula OR the fog, naming the troll in the alternation to keep the
  // trilogy's other fates (a sequel's fog, a sequel's foe) silent.
  // Transient — a death is an event, not a state. The breath law (#4954)
  // falls silent beside it without help: the room's prose stops naming a
  // living troll, and its `also` gate withholds the anchor — the breath
  // leaves with the creature.
  { id: 'curtains', test: /it's curtains for the troll|the troll breathes his last breath/i, steady: false },
  // "Your sword has begun to glow very brightly." — the elvish blade's
  // ancient alarm (#4990): it gleams blue when trolls and orcs are near,
  // ZORK I's signature danger-radar, proven on the driven ROM the moment
  // the sworded walk walks in on the troll. The ROM keeps the state
  // machine itself — ONE "begun to glow" line at the transition in, and
  // "Your sword is no longer glowing." at the transition out — so the law
  // is transient by design: it answers the beginning, never the state, and
  // the "no longer" line matches nothing and stays silent (the danger
  // passing is not an alarm). The `is glowing` twin is kept in the
  // alternation for re-entry wordings the trilogy may print.
  { id: 'gleam', test: /your sword (?:has begun to glow|is glowing)/i, steady: false },
  // The thief (#5015, the last half of #4954's voice gap): the "lean and
  // hungry" gentleman who roams the dungeon lifting unattended things. The
  // alternation is THREE wordings, every one captured from the shipped
  // zork1.z3 by a driven stakeout (drop the elvish sword in the Cellar and
  // wait; 2026-12-06) — the gap's own law, "write his prose only from a
  // driven encounter", and the living-room floor is NOT his beat (200 driven
  // waits there: nothing):
  //   • passing AND stealing — "A seedy-looking individual with a large bag
  //     just wandered through the room. On the way through, he quietly
  //     abstracted some valuables…"
  //   • passing with nothing — "A "lean and hungry" gentleman just wandered
  //     through, carrying a large bag. Finding nothing of value, he left
  //     disgruntled."
  //   • garrisoned with loot — "Someone carrying a large bag is casually
  //     leaning against one of the walls here. … the bag will be taken only
  //     over his dead body."
  // Transient, and deliberately SILENT on his other lines: the pure exit
  // ("The thief, finding nothing of value, left disgusted." names no presence
  // — he is LEAVING) and the stiletto exchange ("The thief attacks…", "You
  // parry a lightning thrust…") per the troll precedent (#4954: axe-chatter
  // stays quiet — the voice follows the man's APPEARANCES; his death rides
  // the death law, #4966).
  { id: 'thief', test: /seedy-looking individual with a large bag|"lean and hungry" gentleman|leaning against one of the walls/i, steady: false },
  // The face in the black mist (#5026): the afterlife beyond the crystal
  // spheres. Walking west through red → blue → white mist and on into the black
  // reaches a black-walled spherical room where the tale's imprisoned keeper
  // shows itself — "You follow a corridor of black mist into a black walled
  // spherical room. As you enter, a huge and horrible face materializes out of
  // the mist. … 'What brings you here to trouble my imprisonment, wanderer?' it
  // asks." Every wording verbatim from the shipped zork2.z3, driven: s, s, jump
  // (the ravine death) → w (red) → w (blue) → w (white) → w (the black-mist
  // face), the same deterministic seam #4911's mist law already rides. This is
  // the second half of the mist law's honest gap — the colour rooms answered,
  // the afterlife beyond the sphere did not. Transient, and keyed to the
  // APPEARANCE only: the keeper's parting ("The face vanishes and the mist
  // begins to swirl…") and the return to Inside the Barrow are its LEAVING, so
  // they stay silent — the thief/#4954 precedent (the voice follows the
  // creature showing itself, not every syllable about it).
  { id: 'face', test: /corridor of black mist|face materializes out of the mist|what brings you here to trouble my imprisonment/i, steady: false },
]

export function createStorySfx() {
  // Steady laws anchored on the PREVIOUS prompt's reply. A steady law fires
  // on arrival only: it matched last turn and matches again this turn → the
  // state persists → silence. The anchor is `id` for a plain steady law, or
  // `id:key` for a colour-keyed one — so two mist rooms (red, blue, white)
  // stay separate arrivals while one room re-looked is silent. Transient laws
  // ignore this anchor entirely.
  let prevSteady = new Set()
  const anchor = (law, m) => `${law.id}:${law.key ? law.key(m) : ''}`
  return {
    // Called once per PROMPT with the reply that just finished printing, and
    // (since #4933) the finished status band; omit the band and the room-keyed
    // laws decline, exactly like the chime when no band has painted yet.
    // Returns the ids of the laws that must sound, in firing order.
    prompt(reply, band) {
      const text = String(reply || '')
      const room = band === null || band === undefined ? '' : String(roomOfBand(band) || '').toLowerCase()
      const fired = []
      const nowSteady = new Set()
      for (const law of STORY_SFX_LAWS) {
        let m = null
        if (law.room) {
          // A room law without a band cannot know where the player is.
          if (!room) continue
          m = law.room.test(room) ? [room] : null
        } else {
          m = law.test.exec(text)
        }
        if (!m) continue
        // #4954 — a law may carry an `also` prose gate: the VOICE answers only
        // while the prose says so. An unoccupied room — a corpse, a wanderer
        // gone — is silent, and its arrival does not consume the steady
        // anchor: when the creature comes back mid-stay and the room prints
        // its line again, the breath answers then. The voice follows the
        // creature, not the walk.
        if (law.also && !law.also.test(text)) continue
        if (law.steady) {
          const a = anchor(law, m)
          nowSteady.add(a)
          if (prevSteady.has(a)) continue // steady state — already answered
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
