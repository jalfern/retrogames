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
// the throne room for the run's last court — the glass hall is the palace's
// interior and the run's climax — the dungeon drip everywhere else. Status-
// keyed like the brother's, in EX's own vocabulary ('won', not 'win'). When
// #7243 grows the twelve-level run, the last court still answers the throne
// bed; middle courts keep the drip until their own voices are composed.
export function trackFor(g) {
    if (!g || g.status === 'won' || g.status === 'lost' || g.status === 'dying') return null
    return g.levelIndex === LEVEL_COUNT - 1 ? 'popThrone' : 'pop'
}