// PRINCE OF PERSIA EX — the sound spine (pure, testable), shaped after the
// brother's (PrinceOfPersia/music.js): WHICH bed the moment deserves
// (`trackFor`) and the hour's anxiety as tempo (`stepFor`). The beds live in
// AudioController's MUSIC — three original melodies in the Hijaz mode
// (D Eb F# G A Bb C#) composed for this build. `popJaffar` stays dormant
// until a Jaffar exists (#7243); this module never calls it. No DOM, no
// audio calls here — the component reads the decisions and applies them.

import { LEVEL_COUNT } from './levels.js'

// #7573: the hour's anxiety is tempo — the brother's ladder (#326-5), same
// clock scale (CFG.clock ticks, clockText reads them as mm:ss): under five
// minutes the bed tightens, the last minute runs faster still.
export const PRESSURE_MIN = 5 * 60 * 60
export const PRESSURE_RISER = 0.85
export const FINAL_MIN = 60 * 60
export const FINAL_RISER = 0.72
export function stepFor(clock, base) {
    if (clock <= FINAL_MIN) return base * FINAL_RISER
    if (clock <= PRESSURE_MIN) return base * PRESSURE_RISER
    return base
}

// the bed for a moment: silence on the attract and on the death / end cards
// (the original drops to silence when you die; the fanfare outranks the bed),
// the throne room for the run's last court — whatever the last court is, it
// is the palace's interior and the run's climax — the dungeon drip everywhere
// else. Status-keyed like the brother's, in EX's own vocabulary ('won', not
// 'win'). When
// #7243 grows the twelve-level run, the last court still answers the throne
// bed; middle courts keep the drip until their own voices are composed.
export function trackFor(g) {
    if (!g || g.status === 'won' || g.status === 'lost' || g.status === 'dying') return null
    return g.levelIndex === LEVEL_COUNT - 1 ? 'popThrone' : 'pop'
}

// #7595: the bed ducks under the sword clash — the brother's #2667 held duel
// duck, in EX's own words. The exchange is ONE held layback, not a per-clash
// pump: engaged at the first clash cue, held until DUEL_HELD ticks past the
// LAST one, then it glides back up over the quiet. Same depth as the brother's
// (one breath of ~4 dB, never silent).
export const DUEL_DUCK = 0.63
// EX's clash vocabulary: 'parry' (steel on steel), 'guardWind' (the readable
// telegraph), 'guardHit' (the blow that lands), 'strike' (the prince's swing —
// a discrete press, never held). 'hurt' stays out: EX's hurt is also a fall's,
// and a fall is not a duel.
export const DUEL_CUES = ['parry', 'guardWind', 'guardHit', 'strike']
// world ticks (60 fps): the bed returns 1.4 s after the last clash cue.
export const DUEL_HELD = 84
// The exchange state machine — pure, so popexcheck pins it without a browser.
// Feed every tick with the latest clash cue (or null); it returns the tick
// until which the bed stays ducked (0 = not ducked). Engages on any clash cue
// and EXTENDS on later ones; a quiet run past the hold releases it. A hold
// whose clock went backwards is from a run that reset (death, court restart,
// attract) and never survives: a fresh hour must never start already ducked.
export function duelHold(prevUntil, tick, cueType) {
    if (DUEL_CUES.includes(cueType)) return tick + DUEL_HELD
    if (!(prevUntil > 0)) return 0
    if (tick > prevUntil || prevUntil > tick + DUEL_HELD) return 0
    return prevUntil
}