// PRINCE OF PERSIA EX — the sound spine (pure, testable), shaped after the
// brother's (PrinceOfPersia/music.js): WHICH bed the moment deserves
// (`trackFor`) and the hour's anxiety as tempo (`stepFor`). The beds live in
// AudioController's MUSIC — original melodies in the Hijaz mode (D Eb F# G A
// Bb C#) composed for this build: the dungeon drip, the throne room, the
// vizier's grind, (#8276) the lair's chase, and (#8431) the full score — a
// bed of its own for every court between the two. Stage 5 slice 1 woke the
// third: `popJaffar` plays while the vizier stands between the prince and
// the door (trackFor's vizier law, ported from the rebuild). No DOM, no
// audio calls here — the component reads the decisions and applies them.

import { LEVEL_COUNT } from './levels.js'
import { CFG } from './sim.js'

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

// #8431: the full score — a bed of its own for every court. The dungeon drip
// keeps the night court (the run's home voice, zero regression); the throne
// room keeps the throne; courts 1–10 answer their own place — the terrace's
// air, the post's march, the glass's shimmer, the walk's tiptoe, the span's
// fragile leaps, the lair's dread, the mouse's scurry, the chomper's pacing,
// the gallery's paired taps, the no-escape press. Seated by levelIndex; the
// standing laws below still outrank every bed.
export const COURT_BEDS = [
    'pop', 'popMoon', 'popGuard', 'popGlass', 'popSpike', 'popSpan',
    'popLair', 'popMouse', 'popChomper', 'popGallery', 'popNoEscape',
]

// the bed for a moment: silence on the attract and on the death / end cards
// (the original drops to silence when you die; the fanfare outranks the bed),
// the vizier's theme while Jaffar stands between the prince and the door
// (stage 5 slice 1, the rebuild's law verbatim: same room, within eight
// tiles), the lair's chase while the shadow hunts in the merge court
// (#8276), the throne room for the run's last court once he falls — and the
// court's own bed everywhere else (#8431; the dungeon drip for the night
// court). Status-keyed like the brother's, in EX's own vocabulary ('won',
// not 'win').
export function trackFor(g) {
    if (!g || g.status === 'won' || g.status === 'lost' || g.status === 'dying') return null
    const vizier = (g.guards || []).some((q) => !q.dead && q.boss && q.room === g.room &&
        Math.abs(q.x - g.p.x) < 8 * CFG.TILE)
    if (vizier) return 'popJaffar'
    // #8276: the lair's chase gets a voice of its own. In the merge court,
    // once the shadow is awake (the sim's own seep-in check, to the tick) and
    // alive, the drip yields to the chase bed; the merge folds the shadow away
    // and the lair returns to the drip. The vizier's laugh still outranks it —
    // the chase is the shadow's, but the hunt is his.
    if (g.level && g.level.merge && g.shadow && !g.shadow.dead &&
        g.tick > g.shadow.bornAt + CFG.SHADOW_DELAY) return 'popChase'
    if (g.levelIndex === LEVEL_COUNT - 1) return 'popThrone'
    return COURT_BEDS[g.levelIndex] || 'pop'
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