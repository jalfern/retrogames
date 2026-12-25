// GRIND CITY — the music bed + impact pitch law (#3167).
// Pure code, no DOM/AudioContext: the cabinet schedules these voices from its
// sim ticks (pause stops the clock → the bed stops too; the replay runs the
// sim's silent path). grindcheck proves the laws; gcdrive proves the wiring.
// The grooves are ours — nothing sampled or borrowed. ONE groove for the whole
// shelf was scout round 8's finding: seven parks wear seven looks and seven
// lights, and the ear heard the same sunbaked A-minor loop in all of them —
// the THPS bar the squad froze (#7803) carries level identity on its
// soundtrack, so the bed reads the park now: seven original bars, PLAZA
// keeping the shipped #3167 groove byte-identical.

export const STEP = 7   // sim ticks per eighth note — ~129 BPM at 60 Hz
export const BAR = 16   // eighths per loop

// The voice model per bed: bass/riff tables (eighth index → Hz), the hat law
// ('odd' | 'even' | 'none' | an index array), and the note lengths/gains/waves.
// PLAZA is the #3167 groove verbatim — bass triangle A–F–G walk, square
// pentatonic answer, hats on the odd eighths — so stage 0, the attract line and
// every pinned drive keep their exact voice byte for byte.
export const PARK_BEDS = {
    // Sun-baked plaza: the shipped groove, untouched.
    PLAZA: {
        bass: { 0: 110.0, 3: 110.0, 6: 87.31, 8: 110.0, 11: 98.0, 14: 82.41 },
        riff: { 2: 587.33, 5: 659.25, 7: 440.0, 10: 523.25, 13: 880.0 },
        hats: 'odd', hatD: 0.03, hatG: 0.016,
        bassD: 0.22, bassG: 0.05, bassType: 'triangle',
        riffD: 0.09, riffG: 0.028, riffType: 'square',
    },
    // The docks at dusk: D minor 7th, round sine bass, long dub riff, hats on
    // the even eighths and quieter — the haze gets space, not drive.
    'east-district': {
        bass: { 0: 73.42, 6: 55.0, 8: 87.31, 14: 65.41 },
        riff: { 3: 293.66, 7: 349.23, 11: 440.0, 13: 293.66 },
        hats: 'even', hatD: 0.025, hatG: 0.012,
        bassD: 0.26, bassG: 0.048, bassType: 'sine',
        riffD: 0.14, riffG: 0.024, riffType: 'triangle',
    },
    // The quarry at shift: E minor with a driving eighth bass and off-beat
    // stabs — the pit's climb answers with motion.
    'the-quarry': {
        bass: { 0: 82.41, 2: 82.41, 4: 98.0, 6: 82.41, 8: 123.47, 10: 98.0, 12: 82.41, 14: 73.42 },
        riff: { 1: 659.25, 5: 587.33, 9: 493.88, 12: 659.25 },
        hats: [3, 7, 11, 15], hatD: 0.03, hatG: 0.018,
        bassD: 0.16, bassG: 0.052, bassType: 'sawtooth',
        riffD: 0.08, riffG: 0.028, riffType: 'square',
    },
    // The commons' green edge: C major pentatonic, bouncing bass, bright run —
    // the morning park gets the major key the shelf never used.
    'the-commons': {
        bass: { 0: 130.81, 4: 98.0, 8: 130.81, 12: 87.31 },
        riff: { 2: 523.25, 5: 587.33, 7: 659.25, 10: 783.99, 13: 523.25 },
        hats: 'odd', hatD: 0.025, hatG: 0.014,
        bassD: 0.2, bassG: 0.05, bassType: 'triangle',
        riffD: 0.1, riffG: 0.026, riffType: 'triangle',
    },
    // The lot mid-build: F minor mechanical cell — the same two notes answered,
    // hats on the bar's quarters and the push, a structure going up.
    'the-lot': {
        bass: { 0: 87.31, 3: 87.31, 6: 65.41, 8: 87.31, 11: 77.78, 14: 65.41 },
        riff: { 4: 349.23, 6: 349.23, 10: 415.3, 12: 349.23, 14: 349.23 },
        hats: [0, 4, 8, 12, 14], hatD: 0.028, hatG: 0.016,
        bassD: 0.18, bassG: 0.05, bassType: 'square',
        riffD: 0.07, riffG: 0.026, riffType: 'square',
    },
    // The terminal hall: G minor, sparse and indoor — half-note roots, two wide
    // notes, NO hats (the hall does not carry a kit), the lowest gains on the
    // shelf so the SFX own the room.
    'the-terminal': {
        bass: { 0: 98.0, 8: 87.31 },
        riff: { 4: 392.0, 12: 466.16 },
        hats: 'none', hatD: 0.03, hatG: 0.016,
        bassD: 0.5, bassG: 0.045, bassType: 'sine',
        riffD: 0.3, riffG: 0.022, riffType: 'sine',
    },
    // The freight side at shift hour: B minor pulse — fast bass, a blue-note
    // answer and hats on the odd eighths plus the two pushes.
    'the-yards': {
        bass: { 0: 61.74, 4: 61.74, 8: 92.5, 12: 61.74 },
        riff: { 2: 493.88, 6: 440.0, 10: 369.99, 14: 493.88 },
        hats: [1, 3, 4, 5, 7, 9, 11, 12, 13, 15], hatD: 0.026, hatG: 0.015,
        bassD: 0.14, bassG: 0.052, bassType: 'triangle',
        riffD: 0.09, riffG: 0.027, riffType: 'square',
    },
    // The crest at morning (#10853): the climb's own groove — a walking bass
    // that RISES with the terraces (each bar a step up the hill), round sine
    // low end, a bright pentatonic answer on the off-eighths, hats sparse:
    // the morning is open air, not drive.
    'the-crest': {
        bass: { 0: 73.42, 3: 82.41, 6: 92.5, 8: 98.0, 11: 110.0, 14: 123.47 },
        riff: { 2: 587.33, 7: 659.25, 10: 440.0, 13: 880.0 },
        hats: 'even', hatD: 0.024, hatG: 0.011,
        bassD: 0.2, bassG: 0.046, bassType: 'sine',
        riffD: 0.11, riffG: 0.024, riffType: 'triangle',
    },
    // The speedway at noon: A minor, the bass a looping ring — the oval's own
    // two-note cycle (A2–E3 pedal with the C3/G3 passes) under even hats,
    // square and dry: the bank's grade answers with motion, the clock's
    // descent with a pulse that never resolves.
    'the-speedway': {
        bass: { 0: 110.0, 2: 164.81, 4: 110.0, 6: 130.81, 8: 110.0, 10: 164.81, 12: 130.81, 14: 196.0 },
        riff: { 1: 440.0, 5: 523.25, 9: 659.25, 13: 587.33 },
        hats: 'even', hatD: 0.026, hatG: 0.013,
        bassD: 0.17, bassG: 0.05, bassType: 'square',
        riffD: 0.1, riffG: 0.026, riffType: 'triangle',
    },
    // The amphitheatre at dusk: D minor, the bass a slow rising cycle — the
    // tiers' own climb (D2–F2–A2–D3, the C3 pass answering) under even hats,
    // sine and warm: the bowl's steps answer with motion, the lamp-light with
    // a riff that keeps its own time over the crowd.
    'the-amphitheatre': {
        bass: { 0: 73.42, 2: 87.31, 4: 110.0, 6: 146.83, 8: 73.42, 10: 87.31, 12: 110.0, 14: 130.81 },
        riff: { 1: 293.66, 5: 349.23, 9: 440.0, 13: 523.25 },
        hats: 'even', hatD: 0.028, hatG: 0.011,
        bassD: 0.2, bassG: 0.048, bassType: 'sine',
        riffD: 0.12, riffG: 0.022, riffType: 'triangle',
    },
    // The viaduct under the white lid: D minor, the bass a long wet sine
    // under the arches, the riff spaced every fourth step — the pier
    // rhythm's own beat, each note ringing into the next (the wet morning
    // carries the decay). No drive: the overcast hour has none.
    'the-viaduct': {
        bass: { 0: 73.42, 6: 65.41, 8: 73.42, 14: 55.0 },
        riff: { 2: 293.66, 6: 349.23, 10: 440.0, 14: 329.63 },
        hats: 'even', hatD: 0.02, hatG: 0.009,
        bassD: 0.3, bassG: 0.046, bassType: 'sine',
        riffD: 0.18, riffG: 0.021, riffType: 'triangle',
    },
    // The drained tank in gold light: F minor, the bass a dry lane-rhythm
    // pulse (every fourth step — the lane lines' own beat) under even hats,
    // the riff a sparse descending drip high over the bowl (the empty tank's
    // ring — each note decaying into the next the way an empty pool carries
    // sound). No wash: the tank is drained, the hour dry gold, not the
    // viaduct's wet white — the bass is drier, the riff rings longer.
    'the-baths': {
        bass: { 0: 87.31, 4: 87.31, 8: 103.83, 12: 77.78 },
        riff: { 3: 523.25, 7: 415.30, 11: 349.23, 15: 311.13 },
        hats: 'even', hatD: 0.022, hatG: 0.008,
        bassD: 0.2, bassG: 0.045, bassType: 'sine',
        riffD: 0.24, riffG: 0.018, riffType: 'sine',
    },
    // The campus at the last lecture: G minor, a stately march pulse (every
    // fourth step — the quad's own walking rhythm) under even hats, the riff
    // sparse and high — the clock tower's bell over the lawn, each note
    // ringing into the next (the crisp autumn air carries the decay). No
    // wash: the hour is dry and clear, not the viaduct's wet white or the
    // tank's dry gold — the bass is dry, the bell rings long.
    'the-campus': {
        bass: { 0: 98.00, 4: 98.00, 8: 116.54, 12: 87.31 },
        riff: { 2: 587.33, 6: 466.16, 10: 392.00, 14: 349.23 },
        hats: 'even', hatD: 0.021, hatG: 0.008,
        bassD: 0.22, bassG: 0.044, bassType: 'sine',
        riffD: 0.28, riffG: 0.016, riffType: 'triangle',
    },
}

// Voices for eighth-note index i (any integer — wraps into the bar), in the
// park's bed. Tone: {f, d, g, type}; hat: {hat:true, d, g}. Rests return fewer
// voices. `park` is the ridden stage's park key (STAGES[].park); anything
// missing or junk falls back to PLAZA — the shipped groove — so every old call
// site and every pinned drive answers byte-identically.
export function bedVoices(i, park) {
    const b = (typeof park === 'string' && PARK_BEDS[park]) || PARK_BEDS.PLAZA
    const s = ((i % BAR) + BAR) % BAR
    const v = []
    if (b.bass[s] !== undefined) v.push({ f: b.bass[s], d: b.bassD, g: b.bassG, type: b.bassType })
    if (b.riff[s] !== undefined) v.push({ f: b.riff[s], d: b.riffD, g: b.riffG, type: b.riffType })
    const hat = b.hats === 'odd' ? s % 2 === 1
        : b.hats === 'even' ? s % 2 === 0
            : b.hats === 'none' ? false
                : b.hats.includes(s)
    if (hat) v.push({ hat: true, d: b.hatD, g: b.hatG })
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

// ── #3941 slice 178 — THE BOARD HAS A VOICE.
// The plaza was near-silent while you rode: the groove played, the event
// one-shots fired, but the wheels themselves said nothing — speed was a
// number in the HUD, not a sound in the ear. The ROLL bed is the board's
// voice: a filtered-noise floor (AudioController's loop-noise API, #3272 —
// the same bed that carries rain elsewhere) whose loudness AND brightness
// ride the ride. Standing is silence; a slow roll is a muffled hum; top
// speed is a bright roar; the air ducks it (wheels off the ground, the
// world hushes mid-trick); the trucks on steel lift it and open the filter
// (the grind's own clang still fires — this is the continuous scrape under
// it); the slam is a dull scrape that fades as the rider gets back up.
// Attract rides half the voice, the way the bed does. Stall needs no law:
// a stalled board is at speed 0, and speed 0 is silence by construction.
export const ROLL_MAX = 0.07        // the bed's ceiling gain at top speed
export const ROLL_TOP = 14.0        // m/s: the sim's ground-speed ceiling (MAXV; #8520 followed MAXV 11.5 → 14.0 — this mirror follows by name)
export const ROLL_FLOOR = 2.0       // m/s: the roll starts here — standing is silent
export const ROLL_CUT_LO = 260      // Hz: a slow roll is muffled
export const ROLL_CUT_HI = 1500     // Hz: top speed is bright
export const ROLL_AIR_K = 0.3       // airborne: the bed ducks toward a wind hush
export const ROLL_AIR_CUT = 0.55    // airborne: the filter closes with it
export const ROLL_GRIND_K = 1.3     // grinding: trucks on steel lift the bed …
export const ROLL_GRIND_CUT = 2400  // … and open the filter toward the ring
export const ROLL_TUMBLE_K = 1.0    // #5840 — the slam: the scrape is the star — the bed's own ceiling, not a trickle …
export const ROLL_TUMBLE_CUT = 160  // … still a dull scrape, sunk low under the groove
export const ROLL_ATTRACT_K = 0.5   // the demo rides half the voice
export const ROLL_SLIP_T = 0.3       // #5840 — the grip-break window: seconds a landing's scuff lives
export const ROLL_SLIP_ATK = 0.025   // …attacked over 25 ms — a scuff is a bite, not a click
export const ROLL_SLIP_GAIN = 0.03   // …full-grip gain lift (the ceiling still ROLL_MAX)
export const ROLL_SLIP_CUT = 900     // …full-grip brightness lift (the ceiling still ROLL_GRIND_CUT)

// The law: sim facts in, { gain, cutoff } out — gain is the bed's loudness
// (AudioController clamps it to the maxGain the bed was started with), cutoff
// is the lowpass in Hz. Pure and rounded: the cabinet owns the lifecycle
// (start on the ride, hush on pause/hidden/contract, stop on over/menu/
// replay/unmount); grindcheck proves both halves.
export function rollVoice(v) {
    const sp = Math.max(0, Math.min(ROLL_TOP, isFinite(v.speed) ? v.speed : 0))
    const run = Math.max(0, sp - ROLL_FLOOR) / (ROLL_TOP - ROLL_FLOOR)   // 0..1
    let gain = ROLL_MAX * run
    let cut = ROLL_CUT_LO + (ROLL_CUT_HI - ROLL_CUT_LO) * run
    if (v.tumble !== null && v.tumble !== undefined) {
        // the slam: r is recovery progress (0 = the bail, 1 = standing) —
        // the scrape fades out as the rider gets back up, then the play
        // law takes the voice again
        const r = Math.max(0, Math.min(1, isFinite(v.tumble) ? v.tumble : 1))
        gain = ROLL_MAX * ROLL_TUMBLE_K * (1 - r)
        cut = ROLL_TUMBLE_CUT
    } else if (v.air) {
        gain *= ROLL_AIR_K
        cut *= ROLL_AIR_CUT
    } else if (v.grind) {
        gain = Math.min(ROLL_MAX, gain * ROLL_GRIND_K)
        cut = ROLL_GRIND_CUT
    }
    if (v.tumble === null || v.tumble === undefined) {
        // #5840 — SPEED, NOT SLIP: the bed said "rolling" at every speed, but
        // a hard landing should also say "grip breaking" — the wheels scrub
        // for a beat before the roll law takes the voice again. The scuff
        // rides the FLOOR voice only (air and slam own their own laws), and
        // both ceilings hold however hard the landing was. slip absent is
        // the pre-#5840 voice, byte for byte.
        const slip = Math.max(0, Math.min(1, isFinite(v.slip) ? v.slip : 0))
        if (slip > 0 && !v.air) {
            gain = Math.min(ROLL_MAX, gain + ROLL_SLIP_GAIN * slip)
            cut = Math.min(ROLL_GRIND_CUT, cut + ROLL_SLIP_CUT * slip)
        }
    }
    if (v.attract) gain *= ROLL_ATTRACT_K
    return { gain: Math.round(gain * 1e4) / 1e4, cut: Math.round(cut) }
}

// #5840 — the landing's grip break: pure law, landing speed in, 0..1 out.
// Attacked over ROLL_SLIP_ATK so the scuff is a bite, not a click; decays
// quadratically to EXACT zero by ROLL_SLIP_T (the hard-stop discipline every
// law here keeps); grip rides the landing speed — a soft landing barely
// scuffs, a slam digs deep. Junk refuses the scuff: the law answers silence,
// the way the roll law refuses junk speeds.
export function rollSlip(age, v) {
    if (!(age >= 0) || age >= ROLL_SLIP_T) return 0
    const sp = Math.max(0, Math.min(ROLL_TOP, isFinite(v) ? v : 0))
    if (sp <= 0) return 0
    const grip = sp / ROLL_TOP
    const atk = Math.min(1, age / ROLL_SLIP_ATK)
    const d = 1 - age / ROLL_SLIP_T
    return Math.round(atk * d * d * grip * 1e4) / 1e4
}

// The lifecycle law: the bed runs while the board rides — 'play' or
// 'tumble'. menu/over/anything else is silence, and the cabinet stops the
// bed on the frame the phase leaves the ride.
export function rollRuns(phase) {
    return phase === 'play' || phase === 'tumble'
}

// ── #3941 slice 186 — THE FLOW STATE SPEAKS: the tier gets a voice and the
// bed gets to know the state. Slice 166's swell already loudens with chain
// and speed — CONTINUOUS facts — but the flow TIER is a gated STATE (the
// chip's, the law's), and state deserves its own two voices: the CALL that
// announces a rise, and the LIFT that holds the bed above cruise while the
// state lasts. Both are pure tables over the bed's own A-minor pentatonic
// shelf (the riff plays A4·C5·D5·E5·A5; the call climbs the same shelf —
// WARM takes the bed's opening interval, HOT its fifth, REDLINE the top
// shelf the bed has never played), and both refuse junk: no tier, no call,
// no lift. Tier 0 is byte-identical to the pre-slice bed — the groove the
// cold start rides is exactly the groove it always was.

/** The tier call: two tones per tier, from the bed's own shelf — WARM
 *  440→523.25 (A4→C5, the bed's opening minor third — the board wakes),
 *  HOT 587.33→880 (D5→A5, the bed's own fifth — the line opens), REDLINE
 *  1046.50→1318.51 (C6→E6, the shelf above the groove — the summit call).
 *  Junk / tier 0 answers null: silence is the law's answer to no state. */
export const FLOW_CALLS = {
    1: { f1: 440.0, f2: 523.25 },
    2: { f1: 587.33, f2: 880.0 },
    3: { f1: 1046.50, f2: 1318.51 },
}
export const flowVoice = (tier) => FLOW_CALLS[tier] || null

/** The bed lift: the groove sits above its cruise gain while a tier holds —
 *  WARM 1.05, HOT 1.12, REDLINE 1.20. The lift is a STEP per tier, capped
 *  below shrill, and it multiplies the swell rather than replacing it:
 *  bedSwell's own ceiling (1.6) still rules — flow lifts the groove above
 *  wherever the facts already carried it, never resets it. Junk / tier 0
 *  answers exactly 1: the pre-slice bed, byte for byte. */
export const FLOW_BED = { 1: 1.05, 2: 1.12, 3: 1.2 }
export const flowBed = (tier) => FLOW_BED[tier] || 1

// ── #3941 slice 192 — THE GIFT LANDS: the banked gift gets its own voice ──
// Slice 186 gave the flow TIER a voice IN the run (the CALL that announces a
// rise, the LIFT that holds the bed); slices 187-189 made the KEPT tier pay a
// gem gift at bank time — but the gift landed with the gem-bank sound alone,
// and whether REDLINE's +4 should sound different was untested (the README's
// standing gap). This table answers it: at the tick the run ends, the kept
// tier's gift speaks at the till on the call's OWN shelf resolved DOWNWARD —
// the call rises to ANNOUNCE (WARM A4→C5 · HOT D5→A5 · REDLINE C6→E6), the
// gift falls to LAND (C5→A4 · A5→D5 · E6→C6), the same question-answer
// cadence the bed's opening minor third already speaks. The landing IS the
// call reversed, tone for tone — the two never sound alike (one climbs, one
// falls), and both live on the bed's pentatonic shelf. Junk / tier 0 answers
// null: COLD pays silence, byte for byte — the gift law's own honesty, in
// the voice's register.

/** The gift landing: two tones per tier, the call's pair reversed — WARM
 *  523.25→440 (C5→A4, the bed's opening third settling home), HOT
 *  880→587.33 (A5→D5, the bed's own fifth coming down), REDLINE
 *  1318.51→1046.5 (E6→C6, the summit shelf resolving). Junk / tier 0
 *  answers null: the cold run's gift is silence. */
export const GIFT_LANDS = {
    1: { f1: 523.25, f2: 440.0 },
    2: { f1: 880.0, f2: 587.33 },
    3: { f1: 1318.51, f2: 1046.50 },
}
export const giftLand = (tier) => GIFT_LANDS[tier] || null
