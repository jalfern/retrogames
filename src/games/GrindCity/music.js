// GRIND CITY — the music bed + impact pitch law (#3167).
// Pure code, no DOM/AudioContext: the cabinet schedules these voices from its
// sim ticks (pause stops the clock → the bed stops too; the replay runs the
// sim's silent path). grindcheck proves the laws; gcdrive proves the wiring.
// The groove is ours — an original sunbaked A-minor pentatonic loop, nothing
// sampled or borrowed.

export const STEP = 7   // sim ticks per eighth note — ~129 BPM at 60 Hz
export const BAR = 16   // eighths per loop

// Bass: syncopated, low, triangle. A–F–G walk under the line.
const BASS = { 0: 110.0, 3: 110.0, 6: 87.31, 8: 110.0, 11: 98.0, 14: 82.41 }
// Riff: pentatonic answer-phrase, quiet square so SFX stay on top.
const RIFF = { 2: 587.33, 5: 659.25, 7: 440.0, 10: 523.25, 13: 880.0 }

// Voices for eighth-note index i (any integer — wraps into the bar).
// Tone: {f, d, g, type}; hat: {hat:true, d, g}. Rests return fewer voices.
export function bedVoices(i) {
    const s = ((i % BAR) + BAR) % BAR
    const v = []
    if (BASS[s] !== undefined) v.push({ f: BASS[s], d: 0.22, g: 0.05, type: 'triangle' })
    if (RIFF[s] !== undefined) v.push({ f: RIFF[s], d: 0.09, g: 0.028, type: 'square' })
    if (s % 2 === 1) v.push({ hat: true, d: 0.03, g: 0.016 })
    return v
}

// Landing thud law (#3167): more air in = heavier sound out.
// v is the sim's |vy| at touchdown (0.4..9). Pitch falls and gain rises
// monotonically with impact — the "height-scaled" weight the gap brief owed.
export function landThud(v) {
    const k = Math.max(0, Math.min(9, isFinite(v) ? v : 0))
    return { f: Math.max(58, 172 - k * 13), g: Math.min(0.24, 0.05 + k * 0.022), d: 0.10 + k * 0.012 }
}

// #3941 slice 8 (#3964 finding 1) — the VISUAL twin of landThud: more air in
// = deeper crouch out. v is the same |vy| the land event carries (0..9). The
// eye needs what the ear and camera already get: the rider compresses for
// ~300 ms while dust kicks off the deck. Gentle touches (v < 1.5 — rolling
// over a joint) squash nothing, so cruising stays clean. Pure + total: junk
// squashes nothing. Returned depth is added to the cruise crouch by the rig.
export function landSquash(v) {
    const k = Math.max(0, Math.min(9, isFinite(v) ? v : 0))
    return k < 1.5 ? 0 : Math.min(0.30, (k - 1.5) * 0.043)
}

// #3941 slice 8 (#3964 finding 2) — chain pitch ladder: the HUD chain chip
// climbs but the ear doesn't follow — every trick played the fixed 760/980
// two-tone. n is the live chain length (the trick that just banked counts),
// so the tone walks one semitone per extra trick up to +5 and holds — a
// musical escalation, never shrill. n = 1 is byte-identical to the pre-slice
// voice: the first trick of every line sounds exactly as it did before.
export function chainLadder(n) {
    const step = Math.max(0, Math.min(5, (Number.isInteger(n) ? n : 1) - 1))
    const k = Math.pow(2, step / 12)
    return { k, f1: 760 * k, f2: 980 * k }
}

// #3379: attract ducks the bed to 0.6, so the banked line's SFX must duck too —
// otherwise the replayed win jingle (6× square @ g0.11) and the bail sit at full
// street volume over a ducked bed and the lobby ends up louder than the game.
// Pure + total: finite gains scale proportionally; street play is untouched.
export const ATTRACT_SFX = 0.55
export const sfxGain = (g, attract) => g * (attract ? ATTRACT_SFX : 1)

// #4121 item 7 — the till's shelf keys. Every keeper line rides its mood
// contour (KEEPER_NOTES), but the ROOT says which shelf the click came from:
// deck 0 (every deck click sounds byte-identical to before), helm +3, pad +5,
// skate +7 — the A-minor run of the bed (A–C–D–E), four roots distinct by
// ear, small enough that no contour goes shrill. Greet and chatter carry no
// slot and stay on the natural root.
export const KEEPER_SLOT_KEYS = { deck: 0, helm: 3, pad: 5, skate: 7 }

// #4126 — the till walks the wall: the buy chime rides the same shelf keys
// the keeper's voice transposes by, PLUS the row's rung, so a climb up one
// shelf climbs the pitch and the same tier on different shelves sounds
// different. Slot root (deck 0 … skate 7) + rung tops out at 11 semitones —
// every step inside one octave, never shrill — and 24 rows ring like a wall
// instead of one flat ding. Junk reads k 1; deck rung 0 (never sold) is
// byte-identical to the pre-slice 660/880 voice.
export function buyChime(slotKey, rung) {
    const step = Math.min(12, (KEEPER_SLOT_KEYS[slotKey] || 0) + Math.max(0, Number.isInteger(rung) ? rung : 0))
    const k = Math.pow(2, step / 12)
    return { k, f1: 660 * k, f2: 880 * k }
}

// #4173 — the fitting room learns the wall too: equip rode one fixed 560 Hz
// while #4121 had already keyed the keeper's voice and #4126 the buy chime to
// the shelves. equipChime walks the SAME root + rung ladder as buyChime, but
// on the equip base 560 and as a single tap — the buy keeps its two-tone pair,
// so a swap still sounds lighter than a sale. Same laws: one octave max above
// the base, junk reads k 1, and deck rung 0 is byte-identical to the old flat
// ding (the pre-slice equip voice never had a key; now only it and the deck
// shelf sound the same, because the deck sits at root 0).
export function equipChime(slotKey, rung) {
    const step = Math.min(12, (KEEPER_SLOT_KEYS[slotKey] || 0) + Math.max(0, Number.isInteger(rung) ? rung : 0))
    const k = Math.pow(2, step / 12)
    return { k, f: 560 * k }
}

// ── #5655 slice 166 — THE BED BREATHES WITH THE LINE.
// SWELL: chain length and speed lift the groove above its cruise gain — a
// grown line and a fast one play louder, so the park answers the run; a dead
// line or a standing rider settles back. Cruise is exactly 1 (the bed as it
// has always sounded); the climb tops out at 1.6, never shrill.
export const BED_CHAIN_STEP = 0.05  // per banked trick in the line
export const BED_CHAIN_MAX = 0.35   // the chain climb tops out here
export const BED_SPEED_V = 6        // m/s: the speed share starts here
export const BED_SPEED_STEP = 0.05  // per m/s over the cruise speed
export const BED_SPEED_MAX = 0.25
export function bedSwell(chain, speed) {
    const ch = Math.max(0, Math.min(8, Number.isFinite(chain) ? chain : 0))
    const sp = Math.max(0, Math.min(12, isFinite(speed) ? speed : 0))
    return 1 + Math.min(BED_CHAIN_MAX, ch * BED_CHAIN_STEP) + Math.min(BED_SPEED_MAX, Math.max(0, sp - BED_SPEED_V) * BED_SPEED_STEP)
}

// DROP: a bail takes the bed down into the pocket while the rider is down,
// and the groove climbs back over the tumble as the board rests. r is the
// recovery progress (0 = the slam, 1 = standing); r 1 = byte-exact full bed,
// so every non-tumble frame sounds exactly as it did before.
export const BED_DROP = 0.25      // the pocket the bed sits in at the slam
export function bedDrop(r) {
    const k = Math.max(0, Math.min(1, isFinite(r) ? r : 1))
    return BED_DROP + (1 - BED_DROP) * k
}
