// voices — HOW each story law sounds (#4946). storySfx.js decides WHEN the
// story's own words are answered; this module decides the voice that answers,
// one synthesized schedule per law id. It was the inline playStorySfx in
// index.jsx (#4889 item 1); extracted here so a Node check can HEAR the
// schedule against a spy audio object — the same pure-module pattern as
// storySfx.js / scoreDing.js / roomFlash.js, and the house rule unchanged:
// synthesized at runtime through audioController, no assets, and the
// AudioContext is already unlocked by the keystrokes that play the game.
//
// The audio surface used here (all opt-in-delayed, all no-ops when muted):
//   playTone(freq, dur, type, vol, delay)
//   playNoise(dur, vol)                       — raw crackle
//   playFilteredNoise(dur, vol, freq, delay)  — lowpassed burst (#1749)
//   playSweep(start, end, dur, type, vol, pan, delay)

export function playStorySfx(id, audio) {
  if (id === 'grue') {
    // Two low voices a breath apart, creeping up: the beating of a minor
    // second widening is the oldest dread there is. Its loudness (0.06) is
    // the ceiling every other law's voices stay under.
    audio.playSweep(48, 96, 2.2, 'sine', 0.06)
    audio.playSweep(50.5, 101, 2.2, 'sine', 0.035)
  } else if (id === 'hollow') {
    // the voice that says "Fool.": an open hollow fifth, slow, breathy.
    audio.playTone(98, 0.9, 'sine', 0.06)
    audio.playTone(146.83, 0.7, 'sine', 0.028, 0.06)
  } else if (id === 'crash') {
    // the trap door: a noise burst with a low thud underneath.
    audio.playNoise(0.32, 0.12)
    audio.playTone(58, 0.45, 'sine', 0.09, 0.02)
  } else if (id === 'mist') {
    // The afterlife (#4911): a slow minor-third swell at mid-low register,
    // with a thin crystalline shimmer creeping above it — a crystal room
    // answering the mist, not the dread.
    audio.playTone(196, 2.0, 'sine', 0.045)
    audio.playTone(246.94, 2.0, 'sine', 0.03, 0.08)
    audio.playSweep(1174.66, 1567.98, 1.6, 'sine', 0.012)
  } else if (id === 'drip') {
    // The Cellar (#4933): a low stone-hollow hum with two slow water drops
    // over it — each drop a quick downward plop, the second lower and an
    // off-beat later, because cellar water never falls in rhythm.
    audio.playTone(61.74, 1.8, 'sine', 0.03)
    audio.playSweep(1244.5, 330, 0.05, 'sine', 0.04, null, 0.25)
    audio.playSweep(987.77, 246.94, 0.06, 'sine', 0.03, null, 0.95)
  } else if (id === 'troll') {
    // The Troll Room (#4954, deepened #4961): the breath of the thing that
    // "blocks all passages" — a guttural chest hum, a rasp of breath drawn
    // IN, a growl curling between the breaths, and a slower breath OUT an
    // off-beat later (the drip/shadow asymmetry law: this room never falls
    // in rhythm). Deepened per the polish pass on two registers:
    //   • REGISTER SPLIT — the grue's dread owns the 48–101 Hz band (its
    //     twin sweeps land there, and the cellar drop answers crash+grue+drip
    //     with four voices in that band), so the troll lives on BOTH sides of
    //     it: chest hum dropped below the band to E1 (the thing is bigger
    //     than the dread), growl curl lifted above it to a low-mid G3→A2.
    //     No pitched troll voice sits inside the dread band any more — a fast
    //     d-then-n walk cannot phase the creature's breath into the grue's
    //     swell (the dark walk itself never reaches the room: the grue eats
    //     the wanderer one move in, proven on the shipped ROM).
    //   • PHONE CARRIER — phone speakers roll off below ~150 Hz, so a
    //     sub-100 Hz voice left only the two rasps on a phone: "two
    //     glitches". The curl at 196→110 Hz (triangle, its third harmonic
    //     buzzing 588→330) carries the creature on small speakers, and the
    //     schedule reads as ONE breath — short bright inhale, growl between,
    //     long dull exhale off-beat, the direction of breathing audible.
    // Loudness law unchanged: a threat sits at the cellar hum's level (0.03)
    // and never near the grue's dread (0.06).
    audio.playTone(41.2, 1.9, 'sine', 0.03)                            // chest hum, under the dread band
    audio.playFilteredNoise(0.5, 0.026, 320, 0.08)                      // breath in — short, bright
    audio.playSweep(196, 110, 0.6, 'triangle', 0.018, null, 0.55)      // growl curl, above the band, between the breaths
    audio.playFilteredNoise(0.75, 0.02, 240, 0.9)                       // breath out — longer, duller, off-beat
  } else if (id === 'shadow') {
    // Land of Shadow (#4941, deepened #4946): the hush of arrival in the
    // nemesis lands — a breathless noise over a floor-level sub-bass, a faint
    // thin whistle sinking slowly as if something far off heard you and drew
    // breath, and now a SECOND breath an off-beat later (the drip's
    // asymmetry trick — this land never falls in rhythm) with a very quiet
    // heartbeat pulsing under the hum: the land is not empty, it is waiting.
    // Loudness law: every voice here stays under the hum's 0.028, and the
    // whole schedule stays under the grue's dread (0.06).
    audio.playTone(43.65, 2.4, 'sine', 0.028)                        // the hum
    audio.playNoise(1.1, 0.02)                                        // first breath
    audio.playSweep(830.61, 587.33, 1.8, 'sine', 0.008, null, 0.35)  // sinking whistle
    audio.playFilteredNoise(0.85, 0.012, 390, 0.9)                    // second breath, off-beat
    audio.playSweep(74, 46, 0.13, 'sine', 0.015, null, 0.6)           // heartbeat: lub
    audio.playSweep(66, 42, 0.1, 'sine', 0.011, null, 0.83)           //          dub
    audio.playSweep(74, 46, 0.13, 'sine', 0.013, null, 1.7)           // heartbeat: lub
    audio.playSweep(66, 42, 0.1, 'sine', 0.01, null, 1.93)            //          dub
  } else if (id === 'curtains') {
    // The first fight, ended (#4990): the stroke lands, the creature's breath
    // fails, the body falls. The #4961 register-split holds — the throe rides
    // the phone carrier (a sawtooth 196→82 Hz whose third harmonic buzzes
    // 588→246: a big lung emptying, audible even on a tiny speaker) and the
    // fall drops below the dread band to E1 — the troll law's own chest-hum
    // frequency: the body sinks to its root. The score chime (#4886) rings
    // bright and HIGH on this same prompt; this voice is dark and LOW, so the
    // two read as one event — the monster dies here, the adventurer is
    // rewarded there. Delays are asymmetric; this death never falls in rhythm.
    // Loudness law: nothing reaches the grue's dread (0.06).
    audio.playFilteredNoise(0.28, 0.03, 620)                          // the stroke — short, bright, first
    audio.playSweep(196, 82, 0.75, 'sawtooth', 0.02, null, 0.12)    // the throe — a breath failing, pitch collapsing
    audio.playTone(41.2, 0.9, 'sine', 0.028, 0.38)                   // the fall — E1, the troll's own root note
  } else if (id === 'gleam') {
    // "Your sword has begun to glow very brightly." (#4990): not a threat —
    // a cold, pure warning, the blade singing because evil is near. Two
    // high sine voices a fifth apart, the second an off-beat late, with a
    // thin shimmer climbing over them: light arriving, not sound attacking.
    // It stays well under the cellar hum (0.03) — an alarm you notice at the
    // edge of the room, and the dread band belongs to the grue alone.
    audio.playTone(987.77, 1.1, 'sine', 0.018)                          // B5 — the first light
    audio.playTone(1318.51, 1.3, 'sine', 0.012, 0.15)                   // E6 — a fifth above, off-beat
    audio.playSweep(987.77, 1567.98, 1.4, 'sine', 0.008, null, 0.3)    // the shimmer climbing
  } else if (id === 'thief') {
    // The gentleman with the large bag (#5015): the club rings when he shows
    // himself in the ROM's own words — two soft shoe-taps on stone as he
    // wanders in (filtered noise, the second duller and an off-beat later,
    // the house asymmetry law: he never enters in rhythm), a low-mid mumbling
    // curl that sinks a minor third while he "mumbles something about doing
    // unto others", and the snatch LAST — a quick bright glide down a fifth,
    // valuables leaving the room. Register law (#4961): nothing pitched sits
    // in the grue's 48–101 Hz dread band — the mumble rides just above it
    // (G3→E3, 196→165 Hz, staying on the phone carrier), the snatch lives
    // high where the coin would glint.
    // Loudness law: peak 0.018, far under the grue's dread (0.06) and under
    // the cellar hum (0.03) — a prowler is noticed at the edge of the room.
    audio.playFilteredNoise(0.05, 0.012, 900)                            // shoe-tap on stone
    audio.playFilteredNoise(0.07, 0.014, 700, 0.34)                      // second tap — duller, off-beat
    audio.playSweep(196, 164.81, 0.32, 'triangle', 0.014, null, 0.58)    // the mumble, a sinking minor third
    audio.playSweep(784, 523.25, 0.2, 'sine', 0.018, null, 0.92)        // the snatch — down a fifth, last
  } else if (id === 'face') {
    // The keeper of the black mist (#5026): the thing that shows its "huge and
    // horrible face" beyond the crystal spheres and asks, out of its
    // imprisonment, what the wanderer wants. The mist's own voice (#4911) is a
    // crystalline minor-third swell — this is what lives BEHIND the glass, so it
    // answers on the mass, not the shimmer.
    //   • REGISTER SPLIT (#4961) — no pitched voice sits in the grue's 48–101 Hz
    //     dread band: the body is a sub-bass floor below it (40→30 Hz, the mass
    //     that fills the black room), while the menace curl and the spoken
    //     syllables live above it (B3→B2 lean-in, then the word), so a walk into
    //     the face can never phase into the grue's swell.
    //   • PHONE CARRIER — the carried voice (the curl and the word) starts well
    //     above the ~150 Hz phone roll-off, so the dread reads on a small speaker
    //     even though the sub only be felt; the two syllables are the keeper
    //     SPEAKING ("wanderer") — the only law in the family with a voice that
    //     forms words. The curl sinks B3→F3 and stops at the carrier floor.
    //   • ASYMMETRY law — four onsets none in rhythm (0, 0.12, 0.6, 1.0), and the
    //     last is the word sinking away as the mist swirls shut.
    // Loudness law: peak 0.04, under the grue's dread (0.06); a bound thing is
    // huge, but it is not the dark itself.
    audio.playSweep(40, 30, 2.6, 'sine', 0.04)                          // the black mass, under the dread band
    audio.playSweep(246.94, 174.61, 1.6, 'triangle', 0.024, null, 0.12)  // menace curl — B3→F3 lean-in, above the band, on the carrier
    audio.playTone(196, 0.45, 'sawtooth', 0.02, 0.6)                    // first syllable of the word (carrier G3)
    audio.playSweep(180, 150, 0.55, 'sawtooth', 0.018, null, 1.0)       // second syllable sinks — "…wanderer", last
  }
}
