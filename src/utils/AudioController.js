// Audio: synthesized SFX + an original chiptune music engine.
// All music is composed here (original melodies in an 8-bit style) —
// no copyrighted game audio. Everything is generated at runtime via Web Audio.

// MIDI note -> frequency
const f = (n) => 440 * Math.pow(2, (n - 69) / 12)

// A non-finite argument (NaN / ±Infinity leaking out of a title's physics — e.g.
// Defender's hum `50 + |vx|*8` when vx is NaN) makes EVERY AudioParam setter throw
// `... is non-finite` — a page error that can kill the caller's frame loop, not a
// silent no-op. Every scheduling entry point below checks the args it binds to an
// AudioParam and drops the malformed cue instead; finite callers pass through
// byte-for-byte unchanged. Same guard discipline the file already uses at
// setMusicStep (`sec > 0`), setMuffle (`cutoff > 0`) and setMusicLevel (clamp).
const isFin = Number.isFinite

// the music bus level — the ceiling every bed plays under. Exported so a title's
// duck contract and the analyser verification agree on one number (not a mirror).
export const MUSIC_BUS = 0.16

// Perc steps for the `perc` lanes: 0 rest, 1 dum (low thump), 2 tek (dry click).

// Patterns: `lead` (square) + `bass` (triangle) share a step grid. 0 = rest.
export const MUSIC = {
    // ZELDA (#11245 gap 6) — two ORIGINAL beds composed for this build (the
    // header law: original work, never a transcription). The overworld's is a
    // pastoral A-minor wander — an eighth-note lead arcing over a root+fifth
    // bass at step 0.15, the pace of a walk between caves; the dungeon's is
    // a slow chromatic drip at step 0.26 — sparse, uneasy, the tritone (A♭
    // against the E) whispering under every bar the way the dark does. music.js
    // holds the policy; this table holds the voices.
    zeldaOver: {
        step: 0.15,
        lead: [
            69, 72, 76, 72, 69, 72, 76, 79, 77, 76, 72, 76, 74, 72, 69, 0,
            69, 72, 76, 72, 69, 72, 76, 79, 81, 79, 76, 72, 71, 69, 67, 0,
        ],
        bass: [
            45, 0, 52, 0, 45, 0, 52, 0, 41, 0, 48, 0, 43, 0, 45, 0,
            45, 0, 52, 0, 45, 0, 52, 0, 41, 0, 48, 0, 43, 0, 45, 0,
        ],
    },
    zeldaDungeon: {
        step: 0.26,
        lead: [64, 0, 0, 67, 0, 0, 68, 0, 67, 0, 64, 0, 63, 0, 0, 0],
        bass: [40, 0, 0, 0, 39, 0, 0, 0, 40, 0, 0, 0, 38, 0, 0, 0],
    },
    // Cheerful overworld loop, C major
    overworld: {
        step: 0.13,
        lead: [
            72, 76, 79, 84, 81, 79, 76, 79, 74, 77, 81, 86, 84, 81, 77, 74,
            72, 76, 79, 84, 88, 84, 81, 79, 76, 79, 83, 88, 84, 79, 76, 72,
        ],
        bass: [
            48, 0, 55, 0, 48, 0, 55, 0, 53, 0, 57, 0, 53, 0, 55, 0,
            48, 0, 55, 0, 48, 0, 55, 0, 55, 0, 59, 0, 55, 0, 48, 0,
        ],
    },
    // Spookier, sparse underground loop, A minor
    underground: {
        step: 0.16,
        lead: [57, 0, 60, 0, 63, 0, 60, 63, 65, 0, 63, 60, 57, 0, 55, 52],
        bass: [45, 0, 0, 0, 45, 0, 0, 0, 43, 0, 0, 0, 41, 0, 0, 0],
    },
    // #9927: the Starman's bed — an ORIGINAL fast bright run (the header law:
    // never a transcription of the NES star theme). C major I–ii–iii–IV, each
    // chord an eight-step arpeggio pump over a root+fifth bass; step 0.09 is
    // the fastest bed in the table — ten seconds of pure momentum.
    star: {
        step: 0.09,
        lead: [
            72, 76, 79, 84, 79, 76, 72, 76, 74, 77, 81, 86, 81, 77, 74, 77,
            76, 79, 83, 88, 83, 79, 76, 79, 77, 81, 84, 89, 84, 81, 77, 81,
        ],
        bass: [
            48, 0, 55, 0, 48, 0, 55, 0, 50, 0, 57, 0, 50, 0, 57, 0,
            52, 0, 59, 0, 52, 0, 59, 0, 53, 0, 60, 0, 53, 0, 60, 0,
        ],
    },
    // WHIP & CANDLE (#8127 stage 7): the Sovereign's throne room — the keep's
    // own heavy bed. A minor under the curse's tritone (E♭ against the A),
    // step 0.22 — slower than the halls' 0.16, the arena drags — with the bass
    // pumping a heartbeat every half-bar and dipping to the curse's G♯ on the
    // third beat. The original changed music per area; this is the throne's.
    throne: {
        step: 0.22,
        lead: [57, 0, 60, 0, 51, 0, 52, 0, 53, 0, 55, 0, 57, 0, 0, 0],
        bass: [33, 0, 33, 0, 32, 0, 33, 0, 29, 0, 31, 0, 33, 0, 0, 0],
    },
    // WHIP & CANDLE (#8127 stage 7): the clock room — time burning. E minor,
    // a different key from every hall the way the original's clock tower was
    // its own area; step 0.12, urgent but gapped so the room's own tick-tock
    // escapement still speaks on top. An E-pedal hammer with a D swing: the
    // cell never resolves, because the clock never does.
    clocktower: {
        step: 0.12,
        lead: [64, 0, 64, 0, 67, 0, 64, 0, 62, 0, 62, 0, 64, 0, 67, 0],
        bass: [40, 0, 40, 0, 40, 0, 40, 0, 38, 0, 38, 0, 40, 0, 40, 0],
    },
    // WHIP & CANDLE (#8629 stage 2): the cathedral top — the keep's highest
    // point, open sky and the summit's silence as the goal. D minor, a
    // different key from every hall below; step 0.26, slower than the throne's
    // drag — up here the air is thin and the walk is long. The lead rides the
    // moonlight register (D5-A5), one note per bar-pair, more rest than note;
    // the bass walks i–VI–III–VII (D–B♭–F–C) and ends under the lead's F over
    // the C: the cell never resolves, because the summit is the end of the
    // climb, not a cadence.
    summit: {
        step: 0.26,
        lead: [74, 0, 0, 0, 77, 0, 0, 0, 81, 0, 0, 0, 79, 0, 77, 0],
        bass: [38, 0, 0, 0, 34, 0, 0, 0, 41, 0, 0, 0, 36, 0, 0, 0],
    },
    // IRONKEEP: slow Phrygian drone for the torch-lit halls. Long gaps on purpose —
    // a busy loop fights the gunfire, and the silences are what read as "dungeon".
    keep: {
        step: 0.22,
        lead: [
            57, 0, 60, 0, 59, 0, 57, 0, 55, 0, 56, 0, 55, 0, 52, 0,
            57, 0, 60, 0, 64, 0, 62, 0, 60, 0, 59, 0, 57, 0, 45, 0,
        ],
        bass: [
            33, 0, 33, 0, 0, 0, 33, 0, 33, 0, 33, 0, 0, 0, 28, 0,
            31, 0, 31, 0, 0, 0, 31, 0, 28, 0, 28, 0, 0, 0, 26, 0,
        ],
    },
    // IRONKEEP boss: driving D-minor ostinato with tritones, ~2x the tempo.
    siege: {
        step: 0.125,
        lead: [
            62, 0, 65, 62, 0, 68, 65, 0, 63, 0, 66, 63, 0, 69, 66, 0,
            62, 65, 68, 71, 70, 68, 65, 62, 60, 0, 63, 60, 0, 62, 0, 0,
        ],
        bass: [
            38, 38, 0, 38, 38, 0, 38, 38, 36, 36, 0, 36, 36, 0, 36, 36,
            38, 38, 0, 38, 38, 0, 38, 38, 33, 33, 0, 33, 33, 0, 31, 31,
        ],
    },
    // TETRIS (NES): "Korobeiniki" — a traditional Russian folk melody (public
    // domain), arranged here in our own notation. A-section, 32 steps.
    tetris: {
        step: 0.15,
        lead: [
            76, 71, 72, 74, 76, 74, 72, 71, 72, 69, 69, 0, 72, 76, 74, 72,
            71, 72, 74, 76, 79, 76, 74, 72, 71, 74, 72, 69, 69, 0, 0, 0,
        ],
        bass: [
            52, 0, 45, 0, 40, 0, 45, 0, 43, 0, 45, 0, 40, 0, 45, 0,
            52, 0, 45, 0, 40, 0, 45, 0, 43, 0, 40, 0, 28, 0, 0, 0,
        ],
    },
    // JOUST — original heroic march, D minor (not the Rachmaninoff quote
    // the cabinet used; composed for this build)
    joust: {
        step: 0.14,
        lead: [
            62, 65, 69, 74, 72, 69, 65, 62, 67, 70, 74, 79, 77, 74, 70, 67,
            69, 72, 76, 81, 79, 76, 72, 69, 74, 0, 77, 0, 76, 74, 69, 0,
        ],
        bass: [
            38, 0, 45, 0, 38, 0, 45, 0, 43, 0, 50, 0, 43, 0, 50, 0,
            36, 0, 43, 0, 36, 0, 43, 0, 38, 0, 41, 0, 45, 0, 38, 0,
        ],
    },
    // Q*BERT — original bouncy loop, G major. The step grid is LOCKED to the
    // sim's 60Hz hop cadence (a hop is 12 ticks = 0.2s): 0.1s = exactly 2 steps
    // per hop, and the 32-step loop = exactly 16 hops, so the music and the
    // hops stay in phase instead of drifting (0.12 = 5/3 steps per hop read as
    // "stiff" against the 60Hz clock). Pinned in qbertcheck against literals.
    qbert: {
        step: 0.1,
        lead: [
            67, 0, 72, 74, 0, 72, 0, 67, 69, 0, 74, 76, 0, 74, 0, 69,
            71, 0, 76, 79, 0, 76, 0, 71, 67, 0, 64, 67, 71, 0, 74, 0,
        ],
        bass: [
            43, 0, 0, 43, 0, 0, 50, 0, 45, 0, 0, 45, 0, 0, 52, 0,
            47, 0, 0, 47, 0, 0, 55, 0, 43, 0, 0, 43, 0, 0, 50, 0,
        ],
    },
    // MARBLE MADNESS (#1752) — two original beds in the Marsyas IDIOM: the
    // relentless sixteenth-note piano showpiece of the cabinet (continuous
    // arpeggio runs over an octave-pumping left hand, A minor, no rests —
    // the "running" feel is the signature). Marsyas itself is Mark Levinthal's
    // copyrighted 1984 composition, and the header law says no copyrighted game
    // audio, so these melodies are OURS — same breath, same register, same
    // effect, not a transcription (the `joust` call: composed for this build).
    // The finale bed is the variation-up: the same harmony an octave higher,
    // faster step, exactly the way the cabinet's courses each re-voiced it.
    marble: {
        step: 0.085,
        lead: [
            69, 72, 76, 81, 84, 76, 69, 76, 81, 84, 81, 76, 72, 65, 72, 76,
            77, 81, 84, 89, 84, 77, 81, 65, 69, 72, 77, 81, 84, 72, 77, 69,
            79, 83, 86, 79, 74, 79, 83, 86, 83, 74, 79, 67, 71, 74, 79, 83,
            64, 68, 71, 76, 80, 71, 68, 64, 68, 71, 76, 80, 83, 71, 64, 68,
        ],
        bass: [
            45, 57, 45, 57, 45, 57, 45, 57, 45, 57, 45, 57, 45, 57, 45, 57,
            41, 53, 41, 53, 41, 53, 41, 53, 41, 53, 41, 53, 41, 53, 41, 53,
            43, 55, 43, 55, 43, 55, 43, 55, 43, 55, 43, 55, 43, 55, 43, 55,
            40, 52, 40, 52, 40, 52, 40, 52, 40, 52, 40, 52, 40, 52, 40, 52,
        ],
    },
    // "THE FINALE" — SILLY + ULTIMATE: the variation-up. Showpiece octave,
    // tighter step; the left hand stays low so the runs sit on top of it.
    marbleFinale: {
        step: 0.072,
        lead: [
            81, 84, 88, 93, 96, 88, 81, 88, 93, 96, 93, 88, 84, 77, 84, 88,
            89, 93, 96, 101, 96, 89, 93, 77, 81, 84, 89, 93, 96, 84, 89, 81,
            91, 95, 98, 91, 86, 91, 95, 98, 95, 86, 91, 79, 83, 86, 91, 95,
            76, 80, 83, 88, 92, 83, 80, 76, 80, 83, 88, 92, 95, 83, 76, 80,
        ],
        bass: [
            45, 57, 45, 57, 45, 57, 45, 57, 45, 57, 45, 57, 45, 57, 45, 57,
            41, 53, 41, 53, 41, 53, 41, 53, 41, 53, 41, 53, 41, 53, 41, 53,
            43, 55, 43, 55, 43, 55, 43, 55, 43, 55, 43, 55, 43, 55, 43, 55,
            40, 52, 40, 52, 40, 52, 40, 52, 40, 52, 40, 52, 40, 52, 40, 52,
        ],
    },
    // #1758 per-course re-voicing — the cabinet gave every course its own
    // Marsyas arrangement. "MENACE" (INTERMEDIATE): the same motion law in a
    // darker light — Am–G–F#dim–E with chromatic neighbours (the b2 over E is
    // the Phrygian sting) and a lower floor than the base bed. Ours, same law:
    // no rests, octave-pumping left hand, span 23.
    marbleMenace: {
        step: 0.081,
        lead: [
            69, 72, 76, 68, 71, 76, 69, 65, 68, 71, 76, 80, 85, 76, 64, 68,
            67, 71, 74, 66, 69, 74, 67, 62, 65, 69, 74, 79, 84, 74, 62, 66,
            66, 69, 72, 75, 78, 81, 84, 75, 72, 66, 63, 66, 72, 78, 84, 75,
            64, 68, 71, 76, 80, 71, 68, 63, 67, 71, 76, 79, 84, 76, 64, 67,
        ],
        bass: [
            45, 57, 45, 57, 45, 57, 45, 57, 45, 57, 45, 57, 45, 57, 45, 57,
            43, 55, 43, 55, 43, 55, 43, 55, 43, 55, 43, 55, 43, 55, 43, 55,
            42, 54, 42, 54, 42, 54, 42, 54, 42, 54, 42, 54, 42, 54, 42, 54,
            40, 52, 40, 52, 40, 52, 40, 52, 40, 52, 40, 52, 40, 52, 40, 52,
        ],
    },
    // "AERIAL" (the sky-bridges race): brighter tessitura over major colours
    // (A–E–F#m–D) and the signature wide registral jumps — the lead leaps a
    // 12th into its peaks, which is what the bridges look like from above.
    // Mean sits a fifth above the base bed, still under the finale.
    marbleAerial: {
        step: 0.079,
        lead: [
            73, 76, 81, 93, 88, 81, 76, 73, 76, 81, 85, 97, 88, 85, 81, 73,
            76, 79, 83, 95, 91, 88, 83, 79, 76, 83, 88, 100, 95, 88, 83, 76,
            78, 81, 85, 97, 93, 90, 85, 81, 78, 85, 90, 98, 93, 90, 85, 78,
            74, 78, 81, 93, 90, 86, 81, 78, 74, 81, 86, 98, 93, 86, 81, 74,
        ],
        bass: [
            45, 57, 45, 57, 45, 57, 45, 57, 45, 57, 45, 57, 45, 57, 45, 57,
            40, 52, 40, 52, 40, 52, 40, 52, 40, 52, 40, 52, 40, 52, 40, 52,
            42, 54, 42, 54, 42, 54, 42, 54, 42, 54, 42, 54, 42, 54, 42, 54,
            38, 50, 38, 50, 38, 50, 38, 50, 38, 50, 38, 50, 38, 50, 38, 50,
        ],
    },
    // PRINCE OF PERSIA — four original beds in the Hijaz mode (D Eb F# G A Bb C#),
    // composed for this build. Silence stays the default voice of the dungeon:
    // these run under it, sparse and slow, with a darbuka pulse (1=dum 2=tek).
    // "THE DUNGEON" — drip-stone slow, wide rests, root pedal.
    pop: {
        step: 0.24,
        lead: [
            62, 0, 66, 0, 67, 0, 66, 0, 63, 0, 62, 0, 0, 0, 62, 0,
            66, 0, 69, 0, 67, 0, 66, 63, 62, 0, 0, 0, 0, 0, 0, 0,
        ],
        bass: [
            38, 0, 0, 0, 0, 0, 0, 0, 38, 0, 0, 0, 0, 0, 0, 0,
            34, 0, 0, 0, 0, 0, 0, 0, 38, 0, 0, 0, 0, 0, 0, 0,
        ],
        perc: [
            1, 0, 0, 2, 0, 0, 1, 0, 0, 2, 0, 0, 1, 0, 0, 0,
            1, 0, 0, 2, 0, 0, 1, 0, 0, 2, 0, 1, 0, 0, 0, 0,
        ],
    },
    // "THE THRONE ROOM" — palace levels: grander, an octave up, wider leaps.
    popThrone: {
        step: 0.19,
        lead: [
            74, 0, 78, 0, 79, 0, 78, 0, 75, 0, 74, 0, 0, 74, 0, 0,
            78, 0, 81, 0, 79, 0, 78, 0, 75, 0, 78, 0, 79, 78, 75, 0,
        ],
        bass: [
            38, 0, 50, 0, 38, 0, 50, 0, 46, 0, 0, 46, 0, 0, 38, 0,
            38, 0, 50, 0, 38, 0, 50, 0, 45, 0, 0, 0, 45, 0, 38, 0,
        ],
        perc: [
            1, 0, 2, 0, 1, 0, 2, 0, 1, 0, 2, 0, 1, 2, 1, 0,
            1, 0, 2, 0, 1, 0, 2, 0, 1, 2, 1, 0, 1, 2, 1, 0,
        ],
    },
    // "JAFFAR" — the vizier's theme: a fast chromatic-second ostinato, the
    // b2 grinding against the root. Plays while he stands between you and her.
    popJaffar: {
        step: 0.105,
        lead: [
            74, 75, 74, 0, 78, 0, 75, 0, 74, 0, 75, 78, 79, 0, 78, 0,
            75, 0, 74, 0, 78, 0, 81, 0, 82, 0, 81, 0, 79, 0, 75, 0,
        ],
        bass: [
            38, 0, 38, 0, 38, 0, 38, 0, 38, 0, 38, 0, 46, 0, 46, 0,
            38, 0, 38, 0, 38, 0, 38, 0, 45, 0, 45, 0, 45, 0, 46, 0,
        ],
        perc: [
            1, 2, 1, 2, 1, 2, 1, 2, 1, 2, 1, 2, 1, 2, 1, 1,
            1, 2, 1, 2, 1, 2, 1, 2, 1, 2, 1, 1, 2, 1, 2, 1,
        ],
    },
    // "THE SHADOW'S CHASE" — the lair's pursuit (#8276, gap PrinceOfPersiaEx#2):
    // the throne's grandeur stripped to a run. The lead is the chase — a
    // stepwise climb-and-fall, twice, with a cadence home; the bass is that
    // same line an octave down, ONE STEP LATE: a canon in which the shadow
    // re-enacts the prince's steps behind him, the lair's merge made audible.
    // Darbuka drive (dum-tek-tek-dum), no rests to hide in. The 1989 original
    // scores no chase at all — sound effects and silence only — so this is the
    // build's own voice for the moment, designed from the vizier's "hunted"
    // register minus his chromatic grind (#237).
    popChase: {
        step: 0.15,
        lead: [
            74, 75, 74, 71, 70, 69, 67, 66,
            67, 66, 63, 62, 63, 66, 67, 69,
            74, 75, 74, 71, 70, 69, 67, 66,
            63, 62, 63, 66, 62, 0, 62, 0,
        ],
        bass: [
            0, 62, 63, 62, 59, 58, 57, 55,
            54, 55, 54, 51, 50, 51, 54, 55,
            57, 62, 63, 62, 59, 58, 57, 55,
            54, 51, 50, 51, 54, 50, 0, 50,
        ],
        perc: [
            1, 2, 2, 1, 1, 2, 2, 1, 1, 2, 2, 1, 1, 2, 2, 2,
            1, 2, 2, 1, 1, 2, 2, 1, 1, 2, 2, 1, 1, 2, 1, 2,
        ],
    },
    // #8431: the full score — every court between the dungeon and the throne
    // wears its own bed, composed in the same Hijaz mode (D Eb F# G A Bb C#)
    // and the same darbuka vocabulary (1=dum 2=tek). The dungeon drip keeps
    // the night court (the run's home voice) and the throne room keeps the
    // throne; these ten sit between, each answering the court it runs under:
    // the terrace's air, the post's march, the glass's shimmer, the walk's
    // tiptoe, the span's fragile leaps, the lair's dread before the chase,
    // the mouse's scurry, the chomper's pacing, the gallery's paired taps,
    // the no-escape press. `music.js` seats them by court; the standing laws
    // (silence on the cards, the vizier, the chase) still outrank every bed.
    // "THE MOON TERRACE" — airy and high, wide rests: the terrace at night.
    popMoon: {
        step: 0.21,
        lead: [
            74, 0, 78, 0, 81, 0, 0, 79, 78, 0, 74, 0, 0, 0, 73, 0,
            74, 0, 78, 0, 81, 0, 0, 82, 81, 0, 78, 0, 74, 0, 0, 0,
        ],
        bass: [
            38, 0, 0, 0, 45, 0, 0, 0, 38, 0, 0, 0, 0, 0, 0, 0,
            38, 0, 0, 0, 45, 0, 0, 0, 46, 0, 0, 0, 38, 0, 0, 0,
        ],
        perc: [
            1, 0, 0, 0, 2, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0,
            1, 0, 0, 0, 2, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0,
        ],
    },
    // "THE GUARD POST" — a march: steady dum-tek, the lead's repeated call
    // and answer, the bass alternating root and fifth like changing posts.
    popGuard: {
        step: 0.17,
        lead: [
            62, 0, 62, 0, 67, 0, 66, 0, 62, 0, 62, 0, 67, 0, 69, 0,
            66, 0, 67, 0, 62, 0, 0, 0, 57, 0, 62, 0, 66, 0, 62, 0,
        ],
        bass: [
            38, 0, 45, 0, 38, 0, 45, 0, 38, 0, 45, 0, 38, 0, 45, 0,
            43, 0, 50, 0, 43, 0, 50, 0, 38, 0, 45, 0, 38, 0, 45, 0,
        ],
        perc: [
            1, 0, 2, 0, 1, 0, 2, 0, 1, 0, 2, 0, 1, 0, 2, 0,
            1, 0, 2, 0, 1, 0, 2, 0, 1, 2, 1, 2, 1, 0, 1, 0,
        ],
    },
    // "THE HALL OF GLASS" — crystalline arpeggios over a sparse pedal: the
    // mirrors' shimmer, tek ticks like struck glass, resolving to a dum.
    popGlass: {
        step: 0.18,
        lead: [
            74, 78, 81, 85, 81, 78, 74, 78, 73, 78, 81, 85, 81, 78, 73, 78,
            74, 78, 81, 85, 81, 78, 74, 78, 82, 0, 81, 0, 78, 0, 74, 0,
        ],
        bass: [
            38, 0, 0, 45, 0, 0, 38, 0, 0, 45, 0, 0, 38, 0, 0, 0,
            38, 0, 0, 45, 0, 0, 38, 0, 0, 0, 46, 0, 0, 0, 38, 0,
        ],
        perc: [
            0, 0, 2, 0, 0, 0, 2, 0, 0, 0, 2, 0, 0, 0, 2, 0,
            0, 0, 2, 0, 0, 0, 2, 0, 0, 0, 1, 0, 0, 0, 1, 0,
        ],
    },
    // "THE SPIKE WALK" — staccato tiptoe: short notes drowned in rests, the
    // Eb rubbing the D (the mode's own unease), footsteps counted in the dark.
    popSpike: {
        step: 0.20,
        lead: [
            62, 0, 0, 63, 0, 0, 62, 0, 0, 0, 57, 0, 0, 62, 0, 0,
            63, 0, 0, 62, 0, 0, 57, 0, 0, 0, 62, 0, 0, 0, 0, 0,
        ],
        bass: [
            38, 0, 0, 0, 34, 0, 0, 0, 38, 0, 0, 0, 0, 0, 0, 0,
            38, 0, 0, 0, 34, 0, 0, 0, 38, 0, 0, 0, 0, 0, 0, 0,
        ],
        perc: [
            0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 2, 0, 0, 0, 1, 0,
            0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0,
        ],
    },
    // "THE BROKEN SPAN" — fragile wide leaps: the lead falls a twelfth and
    // climbs back, suspended over the chasm; two lonely drum hits per phrase.
    popSpan: {
        step: 0.22,
        lead: [
            74, 0, 0, 0, 62, 0, 0, 0, 66, 0, 0, 0, 50, 0, 0, 0,
            73, 0, 0, 0, 57, 0, 0, 0, 61, 0, 0, 62, 0, 0, 0, 0,
        ],
        bass: [
            38, 0, 0, 0, 0, 0, 0, 0, 34, 0, 0, 0, 0, 0, 0, 0,
            38, 0, 0, 0, 0, 0, 0, 0, 45, 0, 0, 0, 38, 0, 0, 0,
        ],
        perc: [
            1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2, 0, 0, 0,
            1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
        ],
    },
    // "THE SHADOW'S LAIR" — dread before the chase: the slowest bed in the
    // score, low and wide; the lair's bed while the shadow seeps, yielding to
    // popChase the tick it wakes. Two distant dums per cycle: the lair's heart.
    popLair: {
        step: 0.26,
        lead: [
            50, 0, 0, 0, 51, 0, 0, 0, 50, 0, 0, 0, 0, 0, 0, 0,
            57, 0, 0, 0, 55, 0, 0, 0, 54, 0, 0, 0, 0, 0, 0, 0,
        ],
        bass: [
            38, 0, 0, 0, 0, 0, 0, 0, 38, 0, 0, 0, 0, 0, 0, 0,
            42, 0, 0, 0, 0, 0, 0, 0, 34, 0, 0, 0, 38, 0, 0, 0,
        ],
        perc: [
            1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
            1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
        ],
    },
    // "THE PRINCESS'S MOUSE" — a fast scurry: repeated high notes skittering,
    // dum-tek-tek drive, light as the princess herself.
    popMouse: {
        step: 0.12,
        lead: [
            74, 74, 0, 78, 74, 74, 0, 73, 74, 74, 0, 78, 81, 0, 78, 74,
            74, 74, 0, 78, 74, 74, 0, 81, 82, 0, 81, 78, 74, 0, 73, 0,
        ],
        bass: [
            38, 0, 0, 0, 45, 0, 0, 0, 38, 0, 0, 0, 45, 0, 0, 0,
            38, 0, 0, 0, 45, 0, 0, 0, 46, 0, 0, 0, 38, 0, 0, 0,
        ],
        perc: [
            1, 2, 2, 1, 2, 2, 1, 2, 2, 1, 2, 2, 1, 2, 2, 1,
            2, 2, 1, 2, 2, 1, 2, 2, 1, 2, 2, 1, 2, 2, 1, 0,
        ],
    },
    // "THE CHOMPER'S WALK" — ominous pacing: the D-C#-D rub repeated like a
    // pendulum, the bass a slow alternation of root and its shadow.
    popChomper: {
        step: 0.185,
        lead: [
            62, 0, 61, 0, 62, 0, 0, 0, 57, 0, 58, 0, 57, 0, 0, 0,
            62, 0, 61, 0, 62, 0, 0, 0, 66, 0, 67, 0, 66, 0, 62, 0,
        ],
        bass: [
            38, 0, 0, 0, 38, 0, 0, 0, 34, 0, 0, 0, 34, 0, 0, 0,
            38, 0, 0, 0, 38, 0, 0, 0, 34, 0, 0, 0, 38, 0, 38, 0,
        ],
        perc: [
            1, 0, 0, 1, 0, 0, 2, 0, 0, 0, 1, 0, 0, 2, 0, 0,
            1, 0, 0, 1, 0, 0, 2, 0, 0, 0, 1, 0, 0, 2, 0, 0,
        ],
    },
    // "THE GUARDS' GALLERY" — paired call-and-response: the lead's phrases
    // answer each other across the gallery, the bass and taps keeping the
    // guards' posts (two guards, one field — the bed answers in pairs).
    popGallery: {
        step: 0.16,
        lead: [
            62, 66, 69, 0, 66, 62, 0, 0, 69, 73, 69, 0, 66, 62, 0, 0,
            62, 66, 69, 0, 74, 0, 73, 0, 69, 66, 62, 0, 0, 0, 0, 0,
        ],
        bass: [
            38, 0, 45, 0, 38, 0, 45, 0, 43, 0, 50, 0, 43, 0, 50, 0,
            38, 0, 45, 0, 38, 0, 45, 0, 46, 0, 38, 0, 0, 0, 38, 0,
        ],
        perc: [
            1, 0, 1, 0, 2, 0, 1, 0, 1, 0, 1, 0, 2, 0, 1, 0,
            1, 0, 1, 0, 2, 0, 1, 0, 1, 2, 1, 0, 1, 0, 1, 0,
        ],
    },
    // "THE NO-ESCAPE COURT" — relentless press: an ostinato that never
    // resolves, the walls closing in; full darbuka drive, no rests to hide in.
    popNoEscape: {
        step: 0.14,
        lead: [
            62, 63, 62, 61, 62, 63, 62, 0, 57, 58, 57, 55, 57, 58, 57, 0,
            62, 63, 62, 61, 62, 63, 62, 0, 66, 67, 66, 63, 62, 61, 62, 0,
        ],
        bass: [
            38, 0, 38, 0, 38, 0, 38, 0, 34, 0, 34, 0, 34, 0, 34, 0,
            38, 0, 38, 0, 38, 0, 38, 0, 45, 0, 45, 0, 38, 0, 38, 0,
        ],
        perc: [
            1, 2, 1, 2, 1, 2, 1, 2, 1, 2, 1, 2, 1, 2, 1, 2,
            1, 2, 1, 2, 1, 2, 1, 2, 1, 2, 1, 2, 1, 2, 1, 1,
        ],
    },
    // OUT RUN radio — three ORIGINAL tunes composed for this build in the sunlit
    // 1986 beach-cruiser idiom (bright major-key synth-pop lines over a walking
    // bass). These are our own melodies, deliberately NOT the cabinet's tracks.
    // "MAGICAL COAST" — bouncy, syncopated, F major.
    cruise: {
        step: 0.135,
        lead: [
            65, 69, 72, 76, 74, 72, 69, 72, 67, 71, 74, 79, 76, 74, 71, 74,
            65, 69, 72, 77, 76, 72, 69, 65, 69, 72, 76, 81, 79, 76, 72, 69,
        ],
        bass: [
            41, 0, 53, 0, 41, 0, 53, 0, 43, 0, 55, 0, 43, 0, 55, 0,
            41, 0, 53, 0, 41, 0, 53, 0, 45, 0, 57, 0, 45, 0, 41, 0,
        ],
    },
    // "SUNSET RUN" — warmer, wider intervals, C major with a seventh lift.
    sunset: {
        step: 0.16,
        lead: [
            72, 0, 76, 79, 81, 79, 76, 74, 76, 0, 79, 83, 81, 79, 76, 72,
            74, 0, 77, 81, 83, 81, 77, 76, 77, 0, 81, 84, 83, 79, 76, 0,
        ],
        bass: [
            48, 0, 0, 55, 0, 0, 43, 0, 45, 0, 0, 52, 0, 0, 43, 0,
            46, 0, 0, 53, 0, 0, 41, 0, 43, 0, 0, 55, 0, 0, 48, 0,
        ],
    },
    // "BREEZE BOULEVARD" — the fastest of the three, a bright G-major skip.
    breeze: {
        step: 0.12,
        lead: [
            67, 71, 74, 79, 76, 74, 71, 74, 69, 72, 76, 81, 79, 76, 72, 76,
            67, 71, 74, 79, 81, 79, 76, 74, 72, 76, 79, 83, 81, 76, 71, 0,
        ],
        bass: [
            43, 43, 0, 55, 43, 0, 50, 0, 45, 45, 0, 57, 45, 0, 52, 0,
            43, 43, 0, 55, 43, 0, 57, 0, 41, 41, 0, 53, 45, 0, 43, 0,
        ],
    },
    // SSX (#780) — three ORIGINAL big-beat beds, one per mountain, composed for
    // this build (our own melodies, none from the soundtrack). Driving 32-step
    // patterns (1=dum kick, 2=tek hat); the cabinet lifts the tempo with your
    // speed via setMusicStep, so the grid here is the resting tempo.
    // "SIGNAL HILL" — E-minor day drive, the fastest of the three.
    ssxDay: {
        step: 0.115,
        lead: [
            64, 0, 67, 0, 71, 0, 67, 0, 69, 0, 67, 0, 64, 0, 0, 0,
            64, 0, 67, 0, 71, 0, 74, 0, 76, 0, 74, 0, 71, 0, 67, 0,
        ],
        bass: [
            40, 0, 40, 0, 47, 0, 40, 0, 45, 0, 45, 0, 43, 0, 40, 0,
            40, 0, 40, 0, 47, 0, 40, 0, 45, 0, 47, 0, 50, 0, 47, 0,
        ],
        perc: [
            1, 0, 2, 0, 1, 0, 2, 0, 1, 0, 2, 0, 1, 2, 1, 2,
            1, 0, 2, 0, 1, 0, 2, 0, 1, 0, 2, 1, 2, 0, 1, 2,
        ],
        // #11090: the intensity layer — an octave sparkle on the downbeats,
        // original to this build, played only while the bed is lifted.
        lift: [
            76, 0, 0, 0, 83, 0, 0, 0, 81, 0, 0, 0, 76, 0, 0, 0,
            76, 0, 0, 0, 83, 0, 0, 0, 88, 0, 0, 0, 83, 0, 0, 0,
        ],
    },
    // "NEON ASCENT" — A-minor with a b2 grind under the city lights.
    ssxNight: {
        step: 0.13,
        lead: [
            69, 0, 72, 0, 75, 0, 73, 0, 72, 0, 69, 0, 0, 68, 0, 69,
            69, 0, 72, 0, 75, 0, 77, 0, 76, 0, 75, 0, 72, 0, 0, 0,
        ],
        bass: [
            45, 0, 45, 0, 45, 0, 48, 0, 44, 0, 44, 0, 41, 0, 44, 0,
            45, 0, 45, 0, 45, 0, 48, 0, 41, 0, 41, 0, 44, 0, 45, 0,
        ],
        perc: [
            1, 0, 2, 0, 1, 0, 2, 2, 1, 0, 2, 0, 1, 0, 2, 0,
            1, 0, 2, 0, 1, 0, 2, 2, 1, 0, 2, 0, 1, 2, 1, 2,
        ],
        // #11090: the intensity layer — the city's high shine, an octave over
        // the lead's downbeats, original to this build.
        lift: [
            81, 0, 0, 0, 87, 0, 0, 0, 84, 0, 0, 0, 0, 0, 0, 0,
            81, 0, 0, 0, 87, 0, 0, 0, 88, 0, 0, 0, 84, 0, 0, 0,
        ],
    },
    // "LONG SHADOW" — half-time D-minor slalom for the dusk big-air run;
    // wide notes, room between them, so hangs read against the bed.
    ssxDusk: {
        step: 0.145,
        lead: [
            74, 0, 0, 77, 0, 0, 81, 0, 79, 0, 0, 77, 0, 0, 74, 0,
            74, 0, 0, 79, 0, 0, 83, 0, 81, 0, 0, 79, 0, 77, 0, 0,
        ],
        bass: [
            38, 0, 0, 0, 45, 0, 0, 0, 36, 0, 0, 0, 38, 0, 0, 0,
            38, 0, 0, 0, 45, 0, 0, 0, 41, 0, 0, 0, 38, 0, 0, 0,
        ],
        perc: [
            1, 0, 0, 0, 2, 0, 0, 0, 1, 0, 0, 0, 2, 0, 1, 0,
            1, 0, 0, 0, 2, 0, 0, 0, 1, 0, 0, 2, 0, 0, 1, 0,
        ],
        // #11090: the intensity layer — a low warm fifth under the dusk bed
        // (the lead's downbeats an octave down), original to this build.
        lift: [
            62, 0, 0, 0, 0, 0, 0, 0, 67, 0, 0, 0, 0, 0, 0, 0,
            62, 0, 0, 0, 0, 0, 0, 0, 69, 0, 0, 0, 0, 0, 0, 0,
        ],
    },
    // EMBERWOOD (#781) — two ORIGINAL beds for the Cinder Vale, composed for
    // this build. The vale sings in D major under a dusk sky; the dungeons answer
    // in A-minor with long gaps between notes so torchlight feels quiet.
    // "VALE ASCENT" — the overworld walk, brisk and folk-ish.
    emberwoodVale: {
        step: 0.13,
        lead: [
            62, 0, 66, 0, 69, 0, 71, 69, 66, 0, 69, 0, 62, 0, 0, 0,
            67, 0, 69, 0, 71, 0, 74, 71, 69, 0, 66, 0, 62, 0, 66, 0,
        ],
        bass: [
            38, 0, 38, 0, 45, 0, 38, 0, 43, 0, 43, 0, 40, 0, 38, 0,
            38, 0, 38, 0, 45, 0, 38, 0, 43, 0, 45, 0, 38, 0, 0, 0,
        ],
        perc: [
            1, 0, 2, 0, 1, 0, 2, 0, 1, 0, 2, 0, 1, 2, 1, 2,
            1, 0, 2, 0, 1, 0, 2, 0, 1, 0, 2, 0, 1, 2, 2, 0,
        ],
    },
    // "ROOT AND EMBER" — the deep places; half-time, wide rests, low drone.
    emberwoodDeep: {
        step: 0.17,
        lead: [
            57, 0, 0, 60, 0, 0, 62, 0, 64, 0, 0, 0, 60, 0, 59, 0,
            57, 0, 0, 60, 0, 0, 64, 0, 62, 0, 0, 60, 0, 0, 57, 0,
        ],
        bass: [
            45, 0, 0, 0, 45, 0, 0, 0, 41, 0, 0, 0, 43, 0, 0, 0,
            45, 0, 0, 0, 45, 0, 0, 0, 40, 0, 0, 0, 43, 0, 45, 0,
        ],
        perc: [
            1, 0, 0, 0, 2, 0, 0, 0, 1, 0, 0, 0, 2, 0, 0, 0,
            1, 0, 0, 0, 2, 0, 0, 0, 1, 0, 0, 2, 0, 0, 1, 0,
        ],
    },
    // "ASHFELL" — the act-two snowline: the deep drone lifted an octave and
    // thinned out. A cold, sparse, high bell over a low ember drone — the valley
    // you climb above the vale, not a room below it.
    emberwoodAshfell: {
        step: 0.18,
        lead: [
            69, 0, 0, 72, 0, 0, 0, 74, 0, 0, 76, 0, 0, 0, 74, 0,
            0, 0, 72, 0, 0, 74, 0, 0, 71, 0, 0, 0, 69, 0, 0, 0,
        ],
        bass: [
            45, 0, 0, 0, 0, 0, 0, 0, 41, 0, 0, 0, 0, 0, 0, 0,
            45, 0, 0, 0, 0, 0, 0, 0, 40, 0, 0, 0, 0, 0, 0, 0,
        ],
        perc: [
            0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 2, 0, 0, 0,
            0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2, 0,
        ],
    },
    // MOMENTUM RUNNER — three original beds, one per sector, composed for this
    // build. The tempo is the map: city sprints (fastest), the foundry drives
    // (heavy), orbit floats (slowest) — crossing a zone card you feel the
    // sector change in the music before the palette finishes blending.
    // "NEON MEGACITY" — A-minor synthwave sprint, driving eighths.
    runnerCity: {
        step: 0.105,
        lead: [
            69, 0, 72, 76, 74, 72, 69, 67, 69, 0, 72, 76, 79, 76, 74, 72,
            69, 0, 72, 76, 74, 72, 69, 67, 64, 0, 67, 72, 74, 76, 79, 81,
        ],
        bass: [
            45, 45, 0, 45, 45, 45, 0, 45, 45, 45, 0, 45, 45, 45, 0, 45,
            41, 41, 0, 41, 41, 41, 0, 41, 45, 45, 0, 45, 48, 48, 0, 45,
        ],
        perc: [
            1, 0, 2, 0, 1, 0, 2, 0, 1, 0, 2, 0, 1, 0, 2, 0,
            1, 0, 2, 0, 1, 0, 2, 0, 1, 0, 2, 0, 1, 2, 1, 2,
        ],
    },
    // "EMBER GAUNTLET" — D-Phrygian industrial drive: the b2 grinds on every
    // bar while the bass hits like a trip-hammer.
    runnerForge: {
        step: 0.13,
        lead: [
            62, 0, 62, 63, 0, 62, 62, 0, 65, 0, 65, 66, 0, 65, 62, 0,
            62, 0, 62, 63, 0, 62, 65, 0, 69, 0, 66, 65, 62, 0, 0, 0,
        ],
        bass: [
            38, 0, 38, 0, 38, 0, 38, 0, 38, 0, 38, 0, 39, 0, 38, 0,
            38, 0, 38, 0, 38, 0, 38, 0, 36, 0, 36, 0, 31, 0, 31, 0,
        ],
        perc: [
            1, 0, 1, 2, 1, 0, 1, 2, 1, 0, 1, 2, 1, 0, 1, 2,
            1, 0, 1, 2, 1, 0, 1, 2, 1, 0, 1, 2, 1, 2, 1, 2,
        ],
    },
    // "SKY LOOP" — slow F-lydian float, wide rests; the vacuum of the orbital
    // sector. Notes are far apart on purpose: out here the silence is the space.
    runnerOrbit: {
        step: 0.17,
        lead: [
            65, 0, 0, 69, 0, 72, 0, 77, 76, 0, 0, 74, 0, 72, 0, 69,
            65, 0, 0, 69, 0, 73, 0, 77, 76, 0, 74, 0, 72, 0, 65, 0,
        ],
        bass: [
            41, 0, 0, 0, 45, 0, 0, 0, 48, 0, 0, 0, 47, 0, 0, 0,
            41, 0, 0, 0, 45, 0, 0, 0, 46, 0, 0, 0, 41, 0, 0, 0,
        ],
        perc: [
            1, 0, 0, 0, 0, 0, 2, 0, 1, 0, 0, 0, 0, 0, 0, 0,
            1, 0, 0, 0, 0, 0, 2, 0, 1, 0, 0, 0, 0, 0, 2, 0,
        ],
    },
    // COMET DRIFT (#1001) — ORIGINAL big-beat racer bed, composed for this build
    // (our own melody, none from any cabinet). Bright G-major I–vi–IV–V, the
    // arcade-kart idiom: a pumping octave bass under a rising chord-tone hook and
    // a four-on-the-floor kick, so the desert has something under the wheel that
    // isn't just the engine and the crowd. The grid is the resting tempo; index.jsx
    // lifts the step with the player's speed via setMusicStep (the same seam SSX /
    // Out Run ride), so the bed drives harder down Sunset Gulch's long straights.
    comet: {
        step: 0.12,
        lead: [
            67, 0, 71, 0, 74, 0, 71, 0, 64, 0, 67, 0, 71, 0, 67, 0,
            60, 0, 64, 0, 67, 0, 72, 0, 62, 0, 66, 0, 69, 0, 74, 0,
        ],
        bass: [
            43, 43, 0, 55, 43, 0, 50, 0, 40, 40, 0, 52, 40, 0, 47, 0,
            48, 48, 0, 55, 48, 0, 55, 0, 50, 50, 0, 57, 50, 0, 45, 0,
        ],
        perc: [
            1, 0, 2, 0, 1, 0, 2, 0, 1, 0, 2, 0, 1, 0, 2, 0,
            1, 0, 2, 0, 1, 0, 2, 0, 1, 0, 2, 0, 1, 2, 1, 2,
        ],
    },
    // VIPER PIT (#1106) — stage ambient beds, one per pit. Not melodies: the
    // arcade floor noise under the fight. Sparse by design — a busy bed would
    // fight the hits. Alley = crowd murmur + rain drips; Foundry = machinery;
    // Subway = rail hum + track clacks.
    viperAlley: {
        step: 0.21,
        lead: [
            0, 0, 0, 0, 88, 0, 0, 0, 0, 0, 0, 0, 0, 0, 91, 0,
            0, 0, 0, 0, 0, 0, 86, 0, 0, 0, 0, 0, 0, 0, 0, 0,
        ],
        bass: [
            28, 0, 0, 0, 0, 0, 0, 0, 27, 0, 0, 0, 0, 0, 0, 0,
            28, 0, 0, 0, 0, 0, 29, 0, 0, 0, 0, 0, 27, 0, 0, 0,
        ],
        perc: [
            1, 0, 0, 2, 0, 0, 0, 0, 0, 0, 2, 0, 0, 1, 0, 0,
            0, 0, 0, 0, 2, 0, 0, 0, 1, 0, 0, 0, 0, 2, 0, 0,
        ],
    },
    viperFoundry: {
        step: 0.18,
        lead: [
            0, 0, 0, 0, 79, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
            0, 0, 0, 0, 0, 0, 81, 0, 0, 0, 0, 0, 0, 0, 0, 0,
        ],
        bass: [
            25, 0, 26, 0, 25, 0, 26, 0, 25, 0, 26, 0, 24, 0, 25, 0,
            25, 0, 26, 0, 25, 0, 26, 0, 25, 0, 24, 0, 23, 0, 24, 0,
        ],
        perc: [
            1, 0, 0, 2, 0, 0, 1, 0, 1, 0, 0, 2, 0, 1, 0, 0,
            1, 0, 0, 2, 0, 0, 1, 0, 0, 0, 1, 0, 2, 0, 1, 0,
        ],
    },
    viperSubway: {
        step: 0.16,
        lead: [
            0, 0, 0, 0, 0, 0, 0, 0, 84, 0, 0, 0, 0, 0, 0, 0,
            0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 83, 0, 0, 0, 0, 0,
        ],
        bass: [
            31, 0, 0, 0, 31, 0, 0, 0, 33, 0, 0, 0, 33, 0, 0, 0,
            29, 0, 0, 0, 29, 0, 0, 0, 31, 0, 0, 0, 31, 0, 0, 0,
        ],
        perc: [
            1, 0, 2, 0, 1, 0, 2, 0, 1, 0, 2, 0, 1, 0, 2, 0,
            1, 0, 2, 0, 1, 0, 2, 0, 1, 0, 2, 0, 1, 0, 2, 0,
        ],
    },
    // #11853 — the two new pits' beds, same sparse floor-noise law: Docks =
    // water laps under a slow swell + chain clacks across the slip; Pit = the
    // crowd's low roar bed + the bare-bulb hum over it. Not melodies.
    viperDocks: {
        step: 0.23,
        lead: [
            0, 0, 0, 0, 76, 0, 0, 0, 0, 0, 0, 0, 0, 0, 74, 0,
            0, 0, 0, 0, 72, 0, 0, 0, 0, 0, 74, 0, 0, 0, 0, 0,
        ],
        bass: [
            26, 0, 0, 0, 0, 0, 25, 0, 26, 0, 0, 0, 0, 0, 24, 0,
            26, 0, 0, 0, 0, 0, 25, 0, 26, 0, 0, 0, 23, 0, 24, 0,
        ],
        perc: [
            1, 0, 0, 0, 0, 2, 0, 0, 1, 0, 0, 0, 2, 0, 0, 0,
            1, 0, 0, 2, 0, 0, 0, 0, 1, 0, 0, 0, 0, 2, 0, 1,
        ],
    },
    viperPit: {
        step: 0.14,
        lead: [
            0, 0, 0, 0, 0, 0, 0, 0, 88, 0, 0, 0, 0, 0, 0, 0,
            0, 0, 0, 0, 0, 0, 0, 0, 86, 0, 0, 0, 0, 0, 89, 0,
        ],
        bass: [
            24, 0, 23, 0, 24, 0, 23, 0, 24, 0, 23, 0, 22, 0, 23, 0,
            24, 0, 23, 0, 24, 0, 23, 0, 22, 0, 23, 0, 24, 0, 23, 0,
        ],
        perc: [
            1, 0, 2, 1, 0, 2, 0, 1, 1, 0, 2, 1, 0, 2, 1, 0,
            1, 0, 2, 1, 0, 2, 1, 0, 1, 0, 2, 1, 0, 2, 1, 2,
        ],
    },
    // IRON RING (#13262 scout) — six ORIGINAL stage beds, one per home stage,
    // composed for this build (header law: our own melodies, never a cabinet's).
    // The fighting-game law holds (ViperPit #1106): a busy bed fights the hits,
    // so every lead line rests more than it plays — a motif, not a march — over
    // a bass that carries the stage's character. Docklands = neon drive in D
    // minor; Dojo = half-time taiko calls in G minor; Skybridge = a lyrical C
    // major line over a slow root-fifth walk; Foundry = an E minor grind with a
    // tritone bass (E against Bb) under machine perc; Bazaar = a hirajoshi-flavoured
    // lantern tune (D E G A Bb); Depot = a subway funk in E minor.
    ironringDocklands: {
        step: 0.15,
        lead: [
            62, 0, 65, 0, 69, 0, 65, 0, 62, 0, 65, 0, 70, 0, 69, 0,
            62, 0, 65, 0, 69, 0, 72, 0, 70, 0, 69, 0, 65, 0, 62, 0,
        ],
        bass: [
            38, 0, 38, 45, 38, 0, 38, 45, 36, 0, 36, 43, 36, 0, 36, 43,
            38, 0, 38, 45, 38, 0, 38, 45, 34, 0, 34, 41, 36, 0, 36, 43,
        ],
        perc: [
            1, 0, 0, 0, 2, 0, 0, 0, 1, 0, 0, 0, 2, 0, 2, 0,
            1, 0, 0, 0, 2, 0, 0, 0, 1, 0, 0, 0, 2, 0, 2, 2,
        ],
    },
    ironringDojo: {
        step: 0.24,
        lead: [
            67, 0, 0, 0, 0, 0, 0, 0, 65, 0, 0, 0, 0, 0, 0, 0,
            62, 0, 0, 0, 0, 0, 0, 0, 65, 0, 0, 0, 0, 0, 60, 0,
        ],
        bass: [
            31, 0, 0, 0, 0, 0, 0, 0, 31, 0, 0, 0, 0, 0, 0, 0,
            29, 0, 0, 0, 0, 0, 0, 0, 26, 0, 0, 0, 0, 0, 0, 0,
        ],
        perc: [
            1, 0, 0, 0, 0, 0, 2, 0, 1, 0, 0, 0, 0, 0, 0, 0,
            1, 0, 0, 0, 0, 0, 2, 0, 1, 0, 0, 0, 2, 0, 0, 2,
        ],
    },
    ironringSkybridge: {
        step: 0.17,
        lead: [
            72, 0, 0, 74, 0, 0, 76, 0, 79, 0, 0, 76, 0, 0, 74, 0,
            72, 0, 0, 74, 0, 0, 76, 0, 81, 0, 79, 76, 74, 0, 72, 0,
        ],
        bass: [
            48, 0, 0, 0, 43, 0, 0, 0, 45, 0, 0, 0, 48, 0, 0, 0,
            48, 0, 0, 0, 43, 0, 0, 0, 41, 0, 0, 0, 43, 0, 0, 0,
        ],
        perc: [
            0, 0, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 2, 0, 0, 0,
            0, 0, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 2, 0, 2, 0,
        ],
    },
    ironringFoundry: {
        step: 0.16,
        lead: [
            76, 0, 0, 75, 0, 0, 76, 0, 71, 0, 0, 0, 76, 0, 75, 0,
            76, 0, 0, 75, 0, 0, 76, 0, 70, 0, 0, 0, 68, 0, 64, 0,
        ],
        bass: [
            40, 0, 46, 0, 40, 0, 46, 0, 38, 0, 44, 0, 38, 0, 44, 0,
            40, 0, 46, 0, 40, 0, 46, 0, 36, 0, 42, 0, 38, 0, 40, 0,
        ],
        perc: [
            1, 0, 2, 0, 1, 0, 2, 2, 1, 0, 2, 0, 1, 0, 2, 2,
            1, 0, 2, 0, 1, 0, 2, 2, 1, 0, 2, 0, 1, 2, 2, 2,
        ],
    },
    ironringBazaar: {
        step: 0.15,
        lead: [
            62, 0, 64, 0, 67, 0, 69, 0, 70, 0, 69, 0, 67, 0, 64, 0,
            62, 0, 64, 0, 67, 0, 69, 0, 70, 0, 69, 0, 67, 0, 62, 0,
        ],
        bass: [
            38, 0, 0, 0, 45, 0, 0, 0, 38, 0, 0, 0, 45, 0, 0, 0,
            36, 0, 0, 0, 43, 0, 0, 0, 38, 0, 0, 0, 45, 0, 0, 0,
        ],
        perc: [
            0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 2, 0, 0,
            0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 2, 0, 2, 0,
        ],
    },
    ironringDepot: {
        step: 0.13,
        lead: [
            64, 0, 67, 0, 64, 0, 62, 0, 64, 0, 67, 0, 71, 0, 69, 0,
            64, 0, 67, 0, 64, 0, 62, 0, 59, 0, 62, 0, 64, 0, 0, 0,
        ],
        bass: [
            40, 0, 40, 47, 40, 0, 40, 0, 38, 0, 38, 45, 38, 0, 38, 0,
            40, 0, 40, 47, 40, 0, 40, 0, 43, 0, 43, 50, 45, 0, 47, 0,
        ],
        perc: [
            1, 0, 2, 0, 1, 0, 2, 0, 1, 0, 2, 0, 1, 2, 1, 2,
            1, 0, 2, 0, 1, 0, 2, 0, 1, 0, 2, 0, 1, 2, 1, 2,
        ],
    },
    // GARDEN GUARD (#2336) — an ORIGINAL autumn-folk bed, composed for this
    // build (our own melody, none from any cabinet). The orchard at dusk in
    // G major: a bouncy chord-tone skip over an alternating bass (the folk
    // "boom-chick"), with one drier, brighter colour on IV so the loop
    // leans like the lanes do. Lighter than the racer beds — it sits under
    // the pop of the squirrels, not over them.
    garden: {
        step: 0.13,
        lead: [
            67, 0, 71, 0, 74, 76, 74, 71, 67, 0, 76, 0, 74, 71, 67, 0,
            72, 0, 76, 0, 79, 76, 74, 71, 72, 0, 74, 0, 71, 0, 67, 0,
        ],
        bass: [
            43, 0, 50, 0, 43, 0, 50, 0, 40, 0, 47, 0, 40, 0, 47, 0,
            38, 0, 45, 0, 38, 0, 45, 0, 38, 0, 45, 0, 38, 0, 50, 0,
        ],
        perc: [
            1, 0, 0, 2, 1, 0, 0, 2, 1, 0, 0, 2, 1, 0, 2, 2,
            1, 0, 0, 2, 1, 0, 0, 2, 1, 0, 0, 2, 1, 2, 1, 0,
        ],
    },
    // CONTRA (#3047) — TWO ORIGINAL beds in the 1987 cabinet's idiom: the run-and-gun
    // march. Driving E-minor gallop (dotted feel, octave-pumping bass, snare-forward
    // `perc` — the military pulse IS the signature), and the variation-up the fortress
    // gets: octave higher, tritone stabs, tighter step. The cabinet's own theme is
    // Konami's copyrighted melody and the header law says no copyrighted game audio,
    // so these are OURS — same drive, same register, same effect, not a transcription
    // (the `joust`/`marble` precedent). Cadence is LOCKED to the sim clock like
    // qbert's hop law: step 0.1s = exactly 6 world ticks, so the 32-step loop is
    // exactly 192 ticks = 24 rifle cadences (fireCool 8) and 64 MG rounds — the
    // march and the gunfire cannot drift. Loop heat lifts the tempo via setMusicStep
    // at gs.lk (the #2902 loopVoice precedent), pinned in contracheck.
    contra: {
        step: 0.1,
        lead: [
            64, 0, 64, 67, 71, 67, 64, 67, 72, 0, 71, 67, 64, 0, 67, 0,
            67, 0, 67, 72, 76, 72, 67, 72, 74, 0, 77, 74, 81, 77, 74, 71,
        ],
        bass: [
            40, 52, 0, 52, 40, 52, 0, 52, 48, 60, 0, 60, 48, 60, 0, 60,
            43, 55, 0, 55, 43, 55, 0, 55, 50, 62, 0, 62, 47, 59, 47, 0,
        ],
        perc: [
            1, 0, 2, 2, 1, 0, 2, 2, 1, 0, 2, 2, 1, 2, 1, 2,
            1, 0, 2, 2, 1, 0, 2, 2, 1, 2, 1, 2, 1, 2, 2, 0,
        ],
    },
    // THE GATE — the variation-up: Em an octave higher with b5 stabs (78/81 against
    // 76/79 — the tritone the siege beds already speak), step tightened 0.1 -> 0.09.
    contraGate: {
        step: 0.09,
        lead: [
            76, 0, 79, 76, 83, 79, 76, 79, 84, 0, 83, 79, 76, 0, 79, 0,
            78, 0, 81, 78, 85, 81, 78, 81, 86, 0, 85, 81, 78, 0, 76, 0,
        ],
        bass: [
            40, 0, 40, 52, 40, 0, 47, 0, 40, 0, 40, 52, 40, 0, 46, 0,
            42, 0, 42, 54, 42, 0, 45, 0, 43, 0, 43, 55, 42, 0, 43, 0,
        ],
        perc: [
            1, 2, 2, 1, 2, 2, 1, 2, 1, 2, 2, 1, 2, 1, 2, 2,
            1, 2, 2, 1, 2, 2, 1, 2, 1, 2, 1, 2, 2, 1, 2, 2,
        ],
    },
    // STOMPTOWN (#3094) — an ORIGINAL big-beat march for the dusk boulevard,
    // composed for this build (our own melody; none of the 1986 cabinet's audio
    // rides anywhere in this game). The idiom is the 1986 monster-movie cue in
    // chiptune: a slow-heavier E-minor stomp (the kick IS the footfall), a
    // minor-third horn answer, and the tritone lift when the blimp comes in.
    // Octave-pumping left hand, wide rests in the lead so the towers falling
    // stay the loudest thing on the mix.
    stomptown: {
        step: 0.125,
        lead: [
            0, 0, 0, 0, 76, 0, 0, 79, 0, 0, 76, 0, 71, 0, 0, 0,
            0, 0, 0, 0, 76, 0, 0, 79, 83, 0, 84, 0, 83, 0, 79, 0,
        ],
        bass: [
            40, 52, 40, 52, 40, 52, 40, 52, 38, 50, 38, 50, 43, 55, 43, 55,
            40, 52, 40, 52, 40, 52, 40, 52, 42, 54, 42, 54, 43, 42, 40, 38,
        ],
        perc: [
            1, 0, 0, 2, 0, 0, 1, 0, 1, 0, 0, 2, 0, 0, 1, 2,
            1, 0, 0, 2, 0, 0, 1, 0, 1, 2, 0, 2, 1, 2, 1, 2,
        ],
    },
    // PINBALL MULTIBALL bed (#3178): a sparse A-minor ostinato — i–VI–v–i in the
    // bass, high minor colour only on the off-beats, hats thin. It must sit UNDER
    // the bumper/sling volley of a three-ball pack, so most steps are silence.
    pinballMb: {
        step: 0.1,
        lead: [
            84, 0, 0, 81, 0, 76, 0, 0, 84, 0, 0, 79, 0, 76, 0, 0,
            88, 0, 84, 0, 81, 0, 79, 0, 77, 0, 76, 0, 0, 0, 76, 0,
        ],
        bass: [
            33, 0, 33, 33, 0, 33, 0, 33, 33, 0, 33, 33, 0, 33, 0, 33,
            29, 0, 29, 29, 0, 29, 0, 29, 28, 0, 28, 28, 28, 0, 33, 0,
        ],
        perc: [
            0, 0, 2, 0, 0, 0, 2, 0, 0, 0, 2, 0, 0, 0, 2, 0,
            0, 0, 2, 0, 0, 0, 2, 0, 0, 0, 2, 0, 0, 2, 0, 2,
        ],
    },
    // PINBALL SOLO bed (#3304): the single-ball kin of pinballMb — same A-minor
    // house, half the density, one register lower, and NO kick: the plunger pop
    // and the bumper volley are the rhythm section, so the bed must be a patient
    // ostinato UNDER flipper timing, never a second drummer. Root pulse walks
    // i–VII–VI–v (Am G F Em), lead colours only, hats on the 4th step so the
    // seam with the mb bed (hats on the 3rd) reads as the pack arriving.
    // Composed for this build — original melody, none of the 1983 cabinet's
    // audio rides anywhere in this game.
    pinballSolo: {
        step: 0.125,
        lead: [
            0, 0, 76, 0, 0, 72, 0, 0, 0, 69, 0, 0, 72, 0, 0, 0,
            0, 0, 71, 0, 0, 67, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
        ],
        bass: [
            33, 0, 0, 0, 33, 0, 0, 0, 31, 0, 0, 0, 31, 0, 0, 0,
            29, 0, 0, 0, 29, 0, 0, 0, 28, 0, 0, 0, 28, 0, 0, 33,
        ],
        // #3336 item 1 — PHONE voicing: the bass (41–55 Hz) is under a phone
        // speaker's mechanical knee (~150 Hz), so on the smallest speaker the
        // bed was only sparse lead + a thin hat. The mid line walks the SAME
        // i–VII–VI–v harmony as a root–5th ostinato (A3/E4 · G3/D4 · F3/C4 ·
        // E3/B3) every 2 steps, in the band the phone can carry. Patient: a
        // pulsing bed at vol 0.3 peaks ~18 dB under one bumper hit (#3304
        // stays the law — the volley is still the rhythm section).
        mid: [
            57, 0, 64, 0, 57, 0, 64, 0, 55, 0, 62, 0, 55, 0, 62, 0,
            53, 0, 60, 0, 53, 0, 60, 0, 52, 0, 59, 0, 52, 0, 59, 0,
        ],
        perc: [
            0, 0, 0, 2, 0, 0, 0, 2, 0, 0, 0, 2, 0, 0, 0, 2,
            0, 0, 0, 2, 0, 0, 0, 2, 0, 0, 0, 2, 0, 2, 0, 2,
        ],
    },
    // LEMMINGS-LITE (#3879): an ORIGINAL homage to the era's dark baroque organ
    // march — the Amiga graveyard mood, not a transcription. A-minor lament
    // bass (A–Ab–G–Gb–F–E chromatic groan under the phrases), a dotted lead
    // that climbs the tonic then walks a full chromatic descent back, and an
    // E7 hang (G#–B–C#–E, the baroque dominant) whose resolution IS the loop
    // restarting on A. Two heartbeat kicks, two dry hats — the silences carry
    // the menace; a crowded bed would fight the swarm's footsteps.
    lemmings: {
        step: 0.16,
        lead: [
            69, 0, 76, 0, 72, 0, 76, 0,
            71, 70, 68, 0, 69, 0, 0, 0,
            81, 0, 76, 0, 72, 0, 76, 0,
            80, 79, 78, 0, 76, 0, 0, 0,
            77, 0, 76, 0, 75, 0, 74, 0,
            73, 0, 72, 0, 71, 0, 0, 0,
            68, 0, 71, 0, 73, 0, 76, 0,
            72, 0, 0, 0, 69, 0, 0, 0,
        ],
        bass: [
            45, 0, 0, 0, 52, 0, 0, 0,
            45, 0, 0, 0, 44, 0, 0, 0,
            45, 0, 0, 0, 52, 0, 0, 0,
            44, 0, 0, 0, 41, 0, 0, 0,
            45, 0, 0, 0, 52, 0, 0, 0,
            43, 0, 0, 0, 42, 0, 0, 0,
            41, 0, 0, 0, 40, 0, 0, 0,
            40, 0, 0, 0, 40, 0, 0, 0,
        ],
        perc: [
            1, 0, 0, 0, 0, 0, 0, 2, 0, 0, 0, 0, 0, 0, 2, 0,
            1, 0, 0, 0, 0, 0, 0, 2, 0, 0, 0, 0, 0, 0, 2, 0,
            1, 0, 0, 0, 0, 0, 0, 2, 0, 0, 0, 0, 0, 0, 2, 0,
            1, 0, 0, 0, 0, 0, 2, 0, 0, 0, 0, 0, 0, 2, 0, 0,
        ],
    },
    // R-TYPE (#7730) — the cabinet drove a synth loop under every area and
    // this rebuild flew silent between kills. Composed for this build (the
    // header law: no copyrighted game audio, nothing of the 1987 cabinet's
    // notes ride here) — the same BREATH as the cabinet's drive: a fast
    // arpeggio lead over an octave-pumping left hand and a steady kick/tek.
    // The harmony is the Andalusian descent Am-G-F-E, which reads as forward
    // motion; the last bar turns through B to pull the loop back to A.
    rtype: {
        step: 0.095,
        lead: [
            69, 0, 72, 76, 81, 0, 72, 76,
            67, 0, 71, 74, 79, 0, 71, 74,
            65, 0, 69, 72, 77, 0, 69, 72,
            64, 71, 68, 71, 76, 71, 68, 76,
        ],
        bass: [
            45, 57, 0, 57, 45, 57, 0, 57,
            43, 55, 0, 55, 43, 55, 0, 55,
            41, 53, 0, 53, 41, 53, 0, 53,
            40, 52, 0, 52, 40, 52, 47, 59,
        ],
        perc: [
            1, 0, 2, 0, 1, 0, 2, 2,
            1, 0, 2, 0, 1, 0, 2, 2,
            1, 0, 2, 0, 1, 0, 2, 2,
            1, 0, 2, 2, 1, 2, 1, 2,
        ],
    },
    // RTYPE LEG 2/3 BEDS (#11436): the same 8-bit language as `rtype` — square
    // lead, root/octave triangle pump, kick/tek — one bed per leg so the climb
    // has its own voice. rtype2 (the twin-core fortress): D minor, i-VI-iv-V
    // (Dm-Bb-Gm-A), a touch faster and harder than the opening bed. rtype3 (the
    // bridgehead): E minor march, i-VI-III-V7 (Em-C-G-B7), heavier and slower —
    // the gate's weight. Composed for this build (the header law: no copyrighted
    // game audio, nothing of the 1987 cabinet's notes ride here).
    rtype2: {
        step: 0.09,
        lead: [
            74, 0, 77, 81, 74, 0, 77, 81,
            70, 0, 74, 77, 70, 0, 74, 77,
            67, 0, 70, 74, 67, 0, 70, 74,
            69, 73, 76, 73, 69, 73, 76, 81,
        ],
        bass: [
            38, 50, 0, 50, 38, 50, 0, 50,
            46, 58, 0, 58, 46, 58, 0, 58,
            43, 55, 0, 55, 43, 55, 0, 55,
            45, 57, 0, 57, 45, 57, 0, 57,
        ],
        perc: [
            1, 0, 2, 0, 1, 0, 2, 2,
            1, 0, 2, 0, 1, 0, 2, 2,
            1, 0, 2, 0, 1, 0, 2, 2,
            1, 0, 2, 2, 1, 2, 1, 2,
        ],
    },
    rtype3: {
        step: 0.105,
        lead: [
            64, 0, 71, 76, 79, 0, 76, 71,
            67, 0, 72, 76, 79, 0, 76, 72,
            67, 0, 71, 74, 79, 0, 74, 71,
            71, 0, 75, 78, 83, 0, 78, 75,
        ],
        bass: [
            40, 52, 0, 52, 40, 52, 0, 52,
            36, 48, 0, 48, 36, 48, 0, 48,
            43, 55, 0, 55, 43, 55, 0, 55,
            47, 59, 0, 59, 47, 59, 0, 59,
        ],
        perc: [
            1, 0, 2, 0, 1, 0, 2, 0,
            1, 0, 2, 0, 1, 0, 2, 0,
            1, 0, 2, 0, 1, 0, 2, 0,
            1, 0, 2, 2, 1, 2, 1, 2,
        ],
    },
    // ARKANOID: original 8-bit bed (composed for this build, per the law above).
    // A-minor, four bars of an eighth-note lead over a root/octave triangle pump;
    // the last bar climbs through E into G so the loop resolves to A. Deliberately
    // steady — the round seam is `setMusicStep` in the title (3% faster per round,
    // top speed on DOH), so nothing here is the tempo story; the story is the climb.
    arkanoid: {
        step: 0.12,
        lead: [
            69, 0, 69, 72, 0, 76, 0, 72,
            69, 0, 69, 72, 0, 76, 79, 76,
            65, 0, 65, 69, 0, 72, 0, 69,
            67, 0, 67, 71, 0, 74, 76, 74,
        ],
        bass: [
            45, 0, 45, 0, 52, 0, 45, 0,
            45, 0, 45, 0, 52, 0, 45, 0,
            41, 0, 41, 0, 48, 0, 41, 0,
            43, 0, 43, 0, 50, 0, 43, 0,
        ],
        perc: [
            0, 0, 2, 0, 0, 0, 2, 0,
            0, 0, 2, 0, 0, 0, 2, 0,
            0, 0, 2, 0, 0, 0, 2, 0,
            0, 0, 2, 0, 0, 0, 2, 2,
        ],
    },
    // TIDAL RUSH (#8016 item 1): the bay theme — a steady A-major arpeggio
    // over a root/fifth triangle pump with a light kick-snare drive. An
    // original composition (no Wave-Race audio quoted — the brief was the
    // *idiom*: sunny water-court optimism, not those notes). Deliberately
    // steady: the race seam is `setMusicStep` in the title (tempo lifts with
    // hull speed), and the attract loop runs the same bed at low gain.
    tidal: {
        step: 0.125,
        lead: [
            69, 73, 76, 81, 76, 73, 76, 81,
            71, 76, 80, 83, 80, 76, 80, 83,
            66, 73, 78, 81, 78, 73, 78, 81,
            69, 74, 78, 81, 78, 74, 78, 81,
        ],
        bass: [
            45, 0, 52, 0, 45, 0, 52, 0,
            40, 0, 47, 0, 40, 0, 47, 0,
            42, 0, 49, 0, 42, 0, 49, 0,
            38, 0, 45, 0, 38, 0, 45, 0,
        ],
        perc: [
            1, 0, 2, 0, 1, 0, 2, 0,
            1, 0, 2, 0, 1, 0, 2, 0,
            1, 0, 2, 0, 1, 0, 2, 0,
            1, 0, 2, 0, 1, 0, 2, 2,
        ],
    },
    // MARIO KART (#11165 item 8) — the course bed: an original bright F-major
    // race loop (the header law keeps the SNES cart's own tunes out of here —
    // same drive, same register, same effect, not a transcription). I–V–vi–IV
    // in 32 eighth-note steps over a root/fifth bass pump with a dry
    // kick-snare drive; step 0.105 is the race tempo at CFG.top, and the
    // title's seam (setMusicStep) glides it with kart speed — grass drags it
    // toward 0.125 s, a mushroom screams it toward 0.090 s.
    mkcourse: {
        step: 0.105,
        lead: [
            77, 81, 84, 89, 84, 81, 77, 81,
            76, 79, 84, 88, 84, 79, 76, 79,
            74, 77, 81, 86, 81, 77, 74, 77,
            70, 74, 77, 82, 77, 74, 72, 74,
        ],
        bass: [
            41, 0, 48, 0, 41, 0, 48, 0,
            48, 0, 55, 0, 48, 0, 55, 0,
            50, 0, 57, 0, 50, 0, 57, 0,
            46, 0, 53, 0, 46, 0, 43, 0,
        ],
        perc: [
            1, 0, 2, 0, 1, 0, 2, 0,
            1, 0, 2, 0, 1, 0, 2, 0,
            1, 0, 2, 0, 1, 0, 2, 0,
            1, 0, 2, 0, 1, 0, 2, 2,
        ],
    },
    // DONUT PLAINS 1 (#11411, per-course tunes) — the plains bed: an original
    // C-major I–V–vi–I bounce composed for this build (the header law keeps the
    // SNES cart's own tune out — same drive, same register, our melody). The
    // leap-and-return lead (C-G-E-G over the I, B-G-D-G over the V, A-E-C-E
    // over the vi) is the high-noon pasture: open intervals, no tension, the
    // line walks home down G-E-D-C into the loop. Root/fifth bass pump one
    // notch looser than mkcourse (step 0.112 — the plains are a longer ride),
    // kick-snare with a bar-4 fill. track.js DONUT carries bed: 'mkdonut'.
    mkdonut: {
        step: 0.112,
        lead: [
            72, 0, 79, 0, 76, 0, 79, 0,
            71, 0, 79, 0, 74, 0, 79, 0,
            69, 0, 76, 0, 72, 0, 76, 0,
            79, 0, 76, 0, 74, 0, 72, 0,
        ],
        bass: [
            36, 0, 43, 0, 36, 0, 43, 0,
            43, 0, 50, 0, 43, 0, 50, 0,
            45, 0, 52, 0, 45, 0, 52, 0,
            36, 0, 43, 0, 36, 0, 43, 0,
        ],
        perc: [
            1, 0, 2, 0, 1, 0, 2, 0,
            1, 0, 2, 0, 1, 0, 2, 0,
            1, 0, 2, 0, 1, 0, 2, 0,
            1, 0, 2, 0, 1, 2, 2, 0,
        ],
    },
    // GHOST VALLEY 1 (#11411, per-course tunes) — the night-valley bed: an
    // original D-minor Andalusian descent (i–VII–VI–V) composed for this
    // build, the header law keeping the cart's own eerie tune out. The lead
    // falls A-D-F-A over the i, walks G-C-E-C over the VII, Bb-D-F-Bb over
    // the VI, and lifts C# over the V — the harmonic-minor leading tone is
    // the valley's one shiver, the Boo's shadow under the moon. The bass
    // line steps down D-C-Bb-A beneath it; step 0.122 is the slowest bed in
    // the family (the valley is a night ride), kick-snare thinned to a
    // heartbeat. track.js GHOST carries bed: 'mkghost'.
    mkghost: {
        step: 0.122,
        lead: [
            69, 0, 74, 0, 77, 0, 81, 0,
            67, 0, 72, 0, 76, 0, 72, 0,
            70, 0, 74, 0, 77, 0, 82, 0,
            69, 0, 73, 0, 76, 0, 73, 0,
        ],
        bass: [
            38, 0, 45, 0, 38, 0, 45, 0,
            36, 0, 43, 0, 36, 0, 43, 0,
            34, 0, 41, 0, 34, 0, 41, 0,
            33, 0, 40, 0, 33, 0, 40, 0,
        ],
        perc: [
            1, 0, 0, 2, 0, 0, 2, 0,
            1, 0, 0, 2, 0, 0, 2, 0,
            1, 0, 0, 2, 0, 0, 2, 0,
            1, 0, 0, 2, 0, 0, 2, 2,
        ],
    },
    // BOWSER CASTLE 1 (#11411, per-course tunes) — the keep's descent: an
    // original E-Phrygian pedal composed for this build, the header law
    // keeping the cart's own castle tune out. The lead walks DOWN E-D-C-B
    // (i–VII–VI–v) and back up, the C# appearing once (the harmonic-minor
    // shiver under the fire), then the Phrygian second's half-step bite
    // F-E-G-E over the held E — the dread is the interval, not the volume.
    // The bass steps down E-D-C-B beneath the descent (B1 under the last
    // step, then C#2 on the shiver) and opens the last bar to root/fifth
    // fifths; step 0.118 rides between the plains' bounce and the valley's
    // night, kick-snare with a bar-2 and bar-4 fill (the castle's hammer).
    // track.js BOWSER carries bed: 'mkbowser'.
    mkbowser: {
        step: 0.118,
        lead: [
            64, 0, 62, 0, 60, 0, 59, 0,
            64, 0, 62, 0, 60, 0, 63, 0,
            65, 0, 64, 0, 67, 0, 64, 0,
            64, 0, 59, 0, 55, 0, 59, 0,
        ],
        bass: [
            40, 0, 38, 0, 36, 0, 35, 0,
            40, 0, 38, 0, 36, 0, 37, 0,
            45, 0, 43, 0, 41, 0, 40, 0,
            40, 0, 47, 0, 40, 0, 47, 0,
        ],
        perc: [
            1, 0, 2, 0, 1, 0, 2, 0,
            1, 0, 2, 0, 1, 0, 2, 1,
            1, 0, 2, 0, 1, 0, 2, 0,
            1, 0, 2, 0, 1, 2, 2, 0,
        ],
    },
    // DOUBLE DRAGON (#8324) — three ORIGINAL beds for the cabinet's music law
    // (the theme rides under the fight, shifts when a named closer walks in,
    // lifts for the ending run), composed for this build: the header law keeps
    // the 1987 cabinet's own theme out of here — same drive, same register,
    // same effect, not a transcription (the joust/marble/contra/rtype law).
    // "WALNUTS STREET" — the fight theme: an E-Phrygian hook (the F bite is
    // the street's grit) over an octave-pumping bass with a walk-home; kick on
    // the beat, tek off it. The rests keep the bites the loudest thing on the
    // mix — the bed is the street's breath, not a second drummer.
    ddStreet: {
        step: 0.12,
        lead: [
            64, 0, 64, 67, 71, 0, 69, 67, 65, 0, 64, 0, 62, 0, 64, 0,
            64, 0, 64, 67, 72, 0, 71, 69, 67, 0, 65, 67, 64, 0, 0, 0,
        ],
        bass: [
            40, 52, 40, 52, 41, 53, 41, 53, 38, 50, 38, 50, 40, 52, 40, 52,
            40, 52, 40, 52, 43, 55, 43, 55, 41, 53, 41, 53, 40, 52, 40, 52,
        ],
        perc: [
            1, 0, 2, 0, 1, 0, 2, 0, 1, 0, 2, 0, 1, 2, 1, 0,
            1, 0, 2, 0, 1, 0, 2, 0, 1, 0, 2, 2, 1, 2, 1, 2,
        ],
    },
    // "THE CLOSER" — the shift: a quarter faster than the street, the E–Bb
    // tritone taunt (the "who's there" cry) over a grinding Bb floor and an
    // Eb–D chromatic fall home, snare-forward. The announced walk-in (#7354's
    // law) gets this the frame he spawns; his fall is still the boss's moment
    // — the bed holds until the field is clean (bedFor, sim.js).
    ddBoss: {
        step: 0.095,
        lead: [
            64, 70, 64, 70, 64, 0, 65, 0, 67, 0, 70, 0, 69, 0, 70, 0,
            64, 70, 64, 70, 64, 0, 65, 64, 62, 0, 64, 0, 70, 0, 64, 0,
        ],
        bass: [
            40, 52, 40, 52, 40, 52, 40, 52, 34, 46, 34, 46, 34, 46, 34, 46,
            40, 52, 40, 52, 40, 52, 40, 52, 39, 51, 39, 51, 38, 50, 40, 52,
        ],
        perc: [
            1, 0, 2, 2, 1, 0, 2, 1, 1, 0, 2, 2, 1, 0, 2, 2,
            1, 0, 2, 2, 1, 0, 2, 1, 1, 0, 2, 2, 1, 2, 2, 2,
        ],
    },
    // "THE RESCUE" — the lift: the fight's E minor opens to its relative
    // major (G), wider and warmer — the walk to the ropes, the cuts, the
    // cheer. A fifth-leap peak (G–B–E–G5) over a walking root/fifth bass with
    // an A-side lift, stepwise fall home; light kick, sparse tek: the cheer
    // is not a march.
    ddEnd: {
        step: 0.135,
        lead: [
            67, 0, 71, 0, 74, 0, 76, 74, 71, 0, 74, 0, 72, 0, 71, 0,
            67, 0, 71, 0, 76, 0, 79, 76, 74, 0, 72, 0, 71, 0, 0, 0,
        ],
        bass: [
            43, 55, 43, 55, 38, 50, 38, 50, 43, 55, 43, 55, 38, 50, 38, 50,
            43, 55, 43, 55, 38, 50, 38, 50, 45, 57, 45, 57, 43, 55, 43, 55,
        ],
        perc: [
            1, 0, 0, 2, 1, 0, 0, 2, 1, 0, 0, 2, 1, 0, 2, 0,
            1, 0, 0, 2, 1, 0, 0, 2, 1, 0, 0, 2, 1, 0, 2, 2,
        ],
    },
    // #9177 — two place beds: the fight changes rooms, so the room changes the
    // music. Same header law — original work, not a transcription.
    // "THE PRESS ROOM" (stage 3): low and warm, a D-minor hook with the Bb bite
    // the machine hall's cold color, over a D2 pump that shifts to Bb and C;
    // the kick is the press heartbeat, tek the off-beat — steady machinery, not
    // a street brawl.
    ddFactory: {
        step: 0.125,
        lead: [
            62, 0, 65, 0, 69, 0, 65, 62, 60, 0, 62, 0, 65, 0, 62, 0,
            58, 0, 62, 0, 65, 0, 67, 0, 65, 0, 64, 0, 62, 0, 0, 0,
        ],
        bass: [
            38, 50, 38, 50, 38, 50, 38, 50, 34, 46, 34, 46, 36, 48, 36, 48,
            38, 50, 38, 50, 43, 55, 43, 55, 34, 46, 36, 48, 38, 50, 38, 50,
        ],
        perc: [
            1, 0, 2, 2, 1, 0, 2, 0, 1, 0, 2, 2, 1, 0, 2, 2,
            1, 0, 2, 2, 1, 0, 2, 0, 1, 0, 2, 2, 1, 2, 2, 2,
        ],
    },
    // "THE HIDEOUT" (stage 4, before the ropes): colder and sparser — an A
    // minor descent with long air between the notes, a bass that speaks every
    // four steps, a kick like a far-off heartbeat. The room where Marian waits
    // is quiet before the rescue lifts it to "THE RESCUE".
    ddHideout: {
        step: 0.15,
        lead: [
            69, 0, 0, 72, 0, 0, 71, 0, 69, 0, 67, 0, 65, 0, 0, 0,
            64, 0, 65, 0, 67, 0, 0, 69, 67, 0, 65, 0, 64, 0, 0, 0,
        ],
        bass: [
            45, 0, 0, 0, 45, 0, 0, 0, 41, 0, 0, 0, 41, 0, 0, 0,
            43, 0, 0, 0, 43, 0, 0, 0, 40, 0, 0, 0, 45, 0, 0, 0,
        ],
        perc: [
            1, 0, 0, 0, 0, 0, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0,
            1, 0, 0, 0, 0, 0, 0, 0, 2, 0, 0, 0, 1, 0, 0, 0,
        ],
    },
    // PAPERBOY (#10840): the route's bed — three ORIGINAL themes, one per
    // stage, composed for this build in the table's 8-bit voice (the header
    // law: never a transcription of the 1985/1989 originals). The ride is the
    // spec: the tempo carries the route, so each stage gets its own key, its
    // own step and its own density — day is clean, dusk drives, night burns.
    // "MAPLE MORNING" — Maple Street at half past six: C major, step 0.14, a
    // bright root-fifth pump under a bouncing lead that climbs to C6 and
    // breathes on the turnaround. No perc — the morning is clean; the chug
    // arrives at dusk.
    paperboyDay: {
        step: 0.14,
        lead: [
            76, 0, 79, 0, 84, 0, 81, 79, 76, 0, 72, 0, 74, 76, 79, 0,
            81, 0, 79, 76, 72, 0, 74, 76, 79, 0, 76, 74, 72, 0, 0, 0,
        ],
        bass: [
            48, 0, 55, 0, 48, 0, 55, 0, 43, 0, 50, 0, 43, 0, 50, 0,
            48, 0, 55, 0, 48, 0, 55, 0, 43, 0, 50, 0, 48, 0, 55, 0,
        ],
    },
    // "DOWNTOWN HEAT" — Radish Downtown at rush: A-minor, step 0.15, bass in
    // driving eighths (root-fifth, no air) under a lead that falls F->C->G
    // like traffic lights; a dum-tek chug on every bar keeps the wheels
    // talking. The city does not slow for the paper route.
    paperboyDusk: {
        step: 0.15,
        lead: [
            69, 0, 72, 0, 76, 0, 79, 76, 77, 0, 76, 0, 72, 0, 69, 0,
            72, 0, 76, 0, 79, 0, 84, 79, 83, 0, 81, 0, 79, 0, 74, 0,
        ],
        bass: [
            45, 52, 45, 52, 45, 52, 45, 52, 41, 48, 41, 48, 41, 48, 41, 48,
            48, 55, 48, 55, 48, 55, 48, 55, 43, 50, 43, 50, 43, 50, 43, 50,
        ],
        perc: [
            1, 0, 2, 0, 1, 0, 2, 0, 1, 0, 2, 0, 1, 0, 2, 0,
            1, 0, 2, 0, 1, 0, 2, 0, 1, 0, 2, 0, 1, 0, 2, 0,
        ],
    },
    // "IRON HILL BURN" — the night run up Iron Hill: D-minor with an E7
    // harmonic pull in the last bar (the G# is the hill's steep bit), step
    // 0.12 — the fastest bed on the route. Bass pumps eighths D->Bb->F->E7;
    // the lead climbs Dm to C6, then the E7 spread E-G#-B-D lifts the loop
    // back onto its own downbeat. Off-beat teks skip; the night does not walk.
    paperboyNight: {
        step: 0.12,
        lead: [
            74, 0, 77, 0, 81, 0, 84, 81, 82, 0, 81, 0, 77, 0, 74, 0,
            77, 0, 81, 0, 84, 0, 81, 77, 76, 0, 80, 0, 83, 0, 86, 0,
        ],
        bass: [
            38, 45, 38, 45, 38, 45, 38, 45, 34, 41, 34, 41, 34, 41, 34, 41,
            41, 48, 41, 48, 41, 48, 41, 48, 40, 47, 40, 47, 40, 47, 40, 47,
        ],
        perc: [
            1, 0, 0, 2, 1, 0, 0, 2, 1, 0, 0, 2, 1, 0, 0, 2,
            1, 0, 0, 2, 1, 0, 0, 2, 1, 0, 0, 2, 1, 0, 0, 2,
        ],
    },
    // "TRAINING DAY" (#12724) — the course bed: an ORIGINAL driving BMX
    // composition for the end-of-day training run (the header law: never a
    // transcription). G major, step 0.13 — between the route's day (0.14)
    // and night (0.12): the day's brightness with the night's drive, because
    // the course is the day's last word. Bass pumps root-fifth eighths
    // G->D->Em->C->D (the pump is the pedals); the lead leaps G4-B4-D5-G5
    // then answers itself down the scale; the perc is a working backbeat —
    // dum on the beat, tek on the off — the course does not walk, it rolls.
    paperboyCourse: {
        step: 0.13,
        lead: [
            79, 0, 83, 0, 86, 0, 91, 86, 83, 0, 86, 0, 90, 0, 88, 0,
            86, 0, 83, 0, 79, 0, 83, 86, 88, 0, 86, 0, 83, 0, 79, 0,
        ],
        bass: [
            43, 50, 43, 50, 43, 50, 43, 50, 40, 47, 40, 47, 40, 47, 40, 47,
            45, 52, 45, 52, 45, 52, 45, 52, 38, 45, 38, 45, 38, 45, 38, 45,
        ],
        perc: [
            1, 0, 2, 0, 1, 0, 2, 0, 1, 0, 2, 0, 1, 0, 2, 2,
            1, 0, 2, 0, 1, 0, 2, 0, 1, 0, 2, 0, 1, 2, 1, 0,
        ],
    },
    // SKYWARD (#12256) — the sky's melody: an ORIGINAL synthesized bed for the
    // open-ocean flight (the header law: original work, never a transcription).
    // F major, I–vi–IV–V (F–Dm–B♭–C) — the warmest walk on the shelf, and the
    // point is calm: step 0.26 is a slow eighth grid (~115 BPM quarter), the
    // lead a quarter-note arc that soars (A4–C5–F5 in bar one) then settles
    // phrase by phrase, half the steps silent so the wind and the motor keep
    // the air. The bass is a root+fifth pedal a bar at a time — no pump, no
    // Perc: this is score under a flight, not a race. The loop's last note (D5)
    // falls a fourth to the first (A4) so the repeat reads as a new phrase,
    // not a stuck record.
    skyward: {
        step: 0.26,
        lead: [
            69, 0, 72, 0, 77, 0, 72, 0,
            74, 0, 77, 0, 74, 0, 72, 0,
            70, 0, 74, 0, 77, 0, 74, 0,
            72, 0, 76, 0, 79, 0, 74, 0,
        ],
        bass: [
            41, 0, 0, 0, 48, 0, 0, 0,
            38, 0, 0, 0, 45, 0, 0, 0,
            34, 0, 0, 0, 41, 0, 0, 0,
            36, 0, 0, 0, 43, 0, 0, 0,
        ],
    },
    // HEXWARDENS (#12302 gap 1) — an original bed for the lamp-lit table,
    // composed for this build. A slow D-minor chant: one lead note every few
    // steps over a root+fifth bass, half the grid silent — turn-based tactics
    // hands the player long thinking silences, and the bed hums under them
    // instead of filling them. The game thins it to 0.5 while the CPU thinks
    // (setMusicLevel) and steps back to 0.15 while the pause book reads.
    hexwardens: {
        step: 0.24,
        lead: [
            69, 0, 0, 0, 72, 0, 0, 0, 74, 0, 0, 72, 69, 0, 67, 0,
            65, 0, 0, 67, 0, 69, 0, 0, 67, 0, 65, 0, 62, 0, 0, 0,
        ],
        bass: [
            38, 0, 0, 0, 45, 0, 0, 0, 38, 0, 0, 0, 43, 0, 0, 0,
            41, 0, 0, 0, 38, 0, 0, 0, 43, 0, 0, 0, 38, 0, 0, 0,
        ],
    },
    // BOULDER DASH (#12310 gap 0) — an ORIGINAL bed composed for this build
    // (the header law: never a transcription). A dark E-minor drive — i VI III
    // V7 (Em C G B7) — an eighth-note pump over a root+fifth bass at step
    // 0.14, the pace of a dig with a clock behind it. The B7 bar's D# is the
    // cave's whisper: it resolves home at every loop (B4 → E4, a fifth down),
    // and the game holds the bed back for the fanfare's tail so the cave-clear
    // jingle owns its second before the next cave's pump steps in.
    boulderDash: {
        step: 0.14,
        lead: [
            64, 0, 67, 0, 71, 0, 74, 0,
            72, 0, 76, 0, 72, 0, 67, 0,
            67, 0, 71, 0, 74, 0, 71, 0,
            69, 0, 71, 0, 75, 0, 71, 0,
        ],
        bass: [
            40, 0, 47, 0, 40, 0, 47, 0,
            36, 0, 43, 0, 36, 0, 43, 0,
            43, 0, 50, 0, 43, 0, 50, 0,
            35, 0, 42, 0, 35, 0, 42, 0,
        ],
    },
    // BIG LOOP (#12340 gap 1) — four ORIGINAL beds composed for this build,
    // one per ring plus a title bed and a boss bed; the header law holds, so
    // these are our own melodies in the shared idiom, not transcriptions.
    // The rail beds are the rush: a fast eighth-note pump over an octave
    // bass with a four-on-the-floor kick, each ring re-voiced a third higher
    // in character (G minor drive → C minor chase → E minor surge) so RING
    // THREE does not sound like RING ONE at a higher score. THE LONG gets a
    // heavier half-time bed with a tritone grind under it. The seam is
    // src/games/BigLoop/music.js (bedFor), the same shape as every wired title.
    loopTitle: {
        step: 0.13,
        lead: [
            74, 0, 0, 72, 0, 74, 0, 79, 81, 0, 0, 79, 0, 76, 0, 72,
            74, 0, 0, 72, 0, 74, 0, 79, 78, 0, 76, 0, 74, 0, 71, 0,
        ],
        bass: [
            50, 0, 0, 0, 45, 0, 0, 0, 43, 0, 0, 0, 48, 0, 0, 0,
            50, 0, 0, 0, 45, 0, 0, 0, 41, 0, 0, 0, 43, 0, 0, 0,
        ],
        perc: [
            1, 0, 0, 2, 0, 0, 1, 0, 1, 0, 0, 2, 0, 0, 1, 2,
            1, 0, 0, 2, 0, 0, 1, 0, 1, 0, 0, 2, 0, 0, 1, 2,
        ],
    },
    loopRing1: {
        step: 0.1,
        lead: [
            67, 0, 70, 0, 74, 0, 70, 0, 67, 0, 70, 0, 75, 0, 74, 0,
            65, 0, 69, 0, 72, 0, 69, 0, 67, 0, 70, 0, 74, 0, 77, 0,
        ],
        bass: [
            43, 43, 0, 55, 43, 0, 50, 0, 41, 41, 0, 53, 41, 0, 46, 0,
            45, 45, 0, 57, 45, 0, 52, 0, 43, 43, 0, 55, 43, 0, 50, 0,
        ],
        perc: [
            1, 0, 2, 0, 1, 0, 2, 0, 1, 0, 2, 0, 1, 0, 2, 2,
            1, 0, 2, 0, 1, 0, 2, 0, 1, 0, 2, 0, 1, 0, 2, 2,
        ],
    },
    loopRing2: {
        step: 0.095,
        lead: [
            72, 0, 75, 0, 79, 0, 75, 0, 72, 0, 79, 0, 82, 0, 79, 0,
            70, 0, 74, 0, 77, 0, 74, 0, 70, 0, 77, 0, 81, 0, 77, 0,
        ],
        bass: [
            48, 48, 0, 60, 48, 0, 55, 0, 46, 46, 0, 58, 46, 0, 53, 0,
            45, 45, 0, 57, 45, 0, 52, 0, 43, 43, 0, 55, 43, 0, 50, 0,
        ],
        perc: [
            1, 0, 2, 0, 1, 2, 1, 0, 1, 0, 2, 0, 1, 2, 1, 2,
            1, 0, 2, 0, 1, 2, 1, 0, 1, 0, 2, 0, 1, 2, 1, 2,
        ],
    },
    loopRing3: {
        step: 0.09,
        lead: [
            76, 0, 79, 0, 83, 0, 79, 0, 76, 0, 83, 0, 86, 0, 83, 0,
            74, 0, 77, 0, 81, 0, 77, 0, 74, 0, 81, 0, 84, 0, 81, 0,
        ],
        bass: [
            40, 40, 0, 52, 40, 0, 47, 0, 40, 40, 0, 52, 40, 0, 47, 0,
            45, 45, 0, 57, 45, 0, 52, 0, 43, 43, 0, 55, 43, 0, 50, 0,
        ],
        perc: [
            1, 0, 2, 2, 1, 0, 2, 0, 1, 0, 2, 2, 1, 2, 1, 2,
            1, 0, 2, 2, 1, 0, 2, 0, 1, 0, 2, 2, 1, 2, 1, 2,
        ],
    },
    loopLong: {
        step: 0.14,
        lead: [
            63, 0, 62, 0, 63, 0, 68, 0, 63, 0, 62, 0, 63, 0, 70, 0,
            63, 0, 62, 0, 63, 0, 68, 0, 61, 0, 62, 0, 63, 0, 0, 0,
        ],
        bass: [
            39, 0, 0, 39, 0, 0, 38, 0, 39, 0, 0, 39, 0, 0, 44, 0,
            39, 0, 0, 39, 0, 0, 38, 0, 37, 0, 38, 0, 39, 0, 0, 0,
        ],
        perc: [
            1, 0, 0, 0, 1, 0, 0, 2, 1, 0, 0, 0, 1, 0, 2, 0,
            1, 0, 0, 0, 1, 0, 0, 2, 1, 0, 0, 0, 1, 2, 1, 2,
        ],
    },
}

class AudioController {
    constructor() {
        this.ctx = null
        this.muted = false
        this.initialized = false
        this.musicGain = null
        this.analyser = null
        this.music = null
        this.pendingStep = null
        // #3052: lazy fine-resolution spectrum tap (see _spectrum)
        this.spectrumAnalyser = null
        // held fraction of the bus from setMusicLevel (ducks recover to it)
        this.musicScale = 1
        // #1612 item 4 — the low-pass a title muffles its sustained bed through
        // (built lazily on first use so games that never muffle pay nothing).
        this.ambFilter = null
        this.ambTarget = null
        // one-shot SFX scheduled since load (#1130 juice audit: an action that
        // schedules nothing is an action that sounds like nothing). Music steps
        // never count — the bed is not feedback.
        this.sfx = 0
    }

    init() {
        if (!this.ctx) {
            const AudioContext = window.AudioContext || window.webkitAudioContext
            this.ctx = new AudioContext()
        }
        if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume()
        if (!this.musicGain) {
            this.musicGain = this.ctx.createGain()
            this.musicGain.gain.value = this.muted ? 0 : MUSIC_BUS
            this.musicGain.connect(this.ctx.destination)
            this.analyser = this.ctx.createAnalyser()
            this.analyser.fftSize = 256
            this.musicGain.connect(this.analyser) // tap for verification
        }
        this.initialized = true
    }

    setMuted(muted) {
        this.muted = muted
        if (!muted && this.ctx && this.ctx.state === 'suspended') this.ctx.resume()
        if (this.musicGain) this.musicGain.gain.setTargetAtTime(muted ? 0 : MUSIC_BUS, this.ctx.currentTime, 0.02)
    }

    // Duck the music bus for a moment so a one-shot cue (a chase rustle, a door
    // rumble) peaks over the bed instead of into it. `to` is the fraction of the
    // bus held during the cue; the bed then recovers. No-op with no bed/muted.
    duckMusic(to, hold = 0.35) {
        if (!this.ctx || !this.musicGain || this.muted) return
        if (!isFin(to) || !(isFin(hold) && hold > 0)) return
        const t = this.ctx.currentTime
        this.musicGain.gain.cancelScheduledValues(t)
        this.musicGain.gain.setValueAtTime(this.musicGain.gain.value, t)
        this.musicGain.gain.linearRampToValueAtTime(to * MUSIC_BUS, t + 0.03)
        this.musicGain.gain.linearRampToValueAtTime(MUSIC_BUS * this.musicScale, t + hold)
    }

    // Hold the music bus at a fraction of the bus (the attract loop runs the
    // bed at low gain — the original's attract had its soundtrack on). The
    // held fraction persists: ducks dip from it and recover to it, so a title
    // riding a swell (#1758: Marble Madness raises the bed with its carry
    // bank) keeps its dynamics through every duck. Call at the transitions
    // that matter — no per-frame spam needed. scale 1 restores the full bus.
    setMusicLevel(scale) {
        if (!isFin(scale)) return // NaN slipped past Math.min/max (both NaN-poisoned) and crashed setTargetAtTime
        const k = Math.max(0, Math.min(1, scale))
        this.musicScale = k
        if (!this.ctx || !this.musicGain || this.muted) return
        this.musicGain.gain.setTargetAtTime(MUSIC_BUS * k, this.ctx.currentTime, 0.05)
    }

    // Slow pitch wobble on the LEAD of the playing bed (a pedalled piano's
    // push near the cadenza — #1758). Pass null to release. Depth in cents
    // stays musical (<30): past that it reads as panic, not vibrato.
    setMusicVibrato(vib) {
        if (this.music) this.music.vibrato = vib || null
    }

    // #1764 item 7 stage 5 — TRUE HRTF. A panned cue is placed on the unit
    // sphere at its bearing and coloured by the browser's head-related transfer
    // kernel (PannerNode panningModel 'HRTF'): the pinna cues the stage-3/4
    // field only *tilted* with an equal-power StereoPanner. The panner COLOURS
    // only — it never re-attenuates, because `prox` already scales loudness at
    // every Magic Carpet call site (stage 4), so rolloffFactor is pinned to 0
    // (a second distance law here would double-duck far cues). Opt-in law is
    // unchanged: pan === null connects direct, so no other title's sound moves,
    // and the fallback to an equal-power StereoPanner preserves the old lean on
    // engines without a PannerNode/HRTF kernel. Returns null when the caller
    // wants mono (null pan) or the engine has neither node, so the caller's
    // `else` connects straight to the bus/destination.
    _panner(pan, t, dest) {
        if (pan === null || !isFin(pan)) return null // a NaN lean connects direct, never NaN into pan/position
        const p = Math.max(-1, Math.min(1, pan))
        // ~±66° azimuth: full ear at the rail, never the 90° HRTF degeneracy.
        const az = p * 1.15
        if (this.ctx.createPanner) {
            const n = this.ctx.createPanner()
            n.panningModel = 'HRTF'
            n.distanceModel = 'linear'
            n.refDistance = 1
            n.maxDistance = 1000
            n.rolloffFactor = 0
            const x = Math.sin(az), z = -Math.cos(az)
            if (n.positionX) {
                n.positionX.setValueAtTime(x, t)
                n.positionY.setValueAtTime(0, t)
                n.positionZ.setValueAtTime(z, t)
            } else if (n.setPosition) {
                n.setPosition(x, 0, z)
            }
            n.connect(dest)
            return n
        }
        if (this.ctx.createStereoPanner) {
            const n = this.ctx.createStereoPanner()
            n.pan.setValueAtTime(p, t)
            n.connect(dest)
            return n
        }
        return null
    }

    // ---- one-shot SFX ----
    // pan (-1..1, or null) is opt-in (same law as playSweep's): callers that
    // pass nothing keep the exact old graph, so no other title's sound changes.
    playTone(freq, duration, type = 'square', vol = 0.1, delay = 0, pan = null) {
        if (this.muted || !this.ctx) return
        if (!(isFin(freq) && freq > 0) || !(isFin(duration) && duration > 0) || !isFin(vol) || !isFin(delay)) return
        if (this.ctx.state === 'suspended') this.ctx.resume()
        this.sfx++
        const t = this.ctx.currentTime + delay
        const osc = this.ctx.createOscillator()
        const gain = this.ctx.createGain()
        osc.type = type
        osc.frequency.setValueAtTime(freq, t)
        gain.gain.setValueAtTime(vol, t)
        gain.gain.exponentialRampToValueAtTime(0.01, t + duration)
        osc.connect(gain)
        const pn = this._panner(pan, t, this.ctx.destination)
        if (pn) {
            gain.connect(pn)
        } else {
            gain.connect(this.ctx.destination)
        }
        osc.start(t); osc.stop(t + duration)
    }

    playNoise(duration, vol = 0.2, pan = null) {
        if (this.muted || !this.ctx) return
        if (!(isFin(duration) && duration > 0) || !isFin(vol)) return
        this.sfx++
        const bufferSize = this.ctx.sampleRate * duration
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate)
        const data = buffer.getChannelData(0)
        for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1
        const noise = this.ctx.createBufferSource(); noise.buffer = buffer
        const gain = this.ctx.createGain()
        gain.gain.setValueAtTime(vol, this.ctx.currentTime)
        gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + duration)
        noise.connect(gain)
        const pn = this._panner(pan, this.ctx.currentTime, this.ctx.destination)
        if (pn) {
            gain.connect(pn)
        } else {
            gain.connect(this.ctx.destination)
        }
        noise.start()
    }

    // a lowpassed noise burst (a crowd murmur, a whoosh) — playNoise's raw
    // crackle reads as static, a bed needs the filter. #1749: the optional
    // delay lets a title layer a second burst under the first (a cross-wind
    // octave shadow, a murmur under a jingle) without a new API.
    playFilteredNoise(duration, vol = 0.2, freq = 800, delay = 0) {
        if (this.muted || !this.ctx) return
        if (!(isFin(duration) && duration > 0) || !(isFin(freq) && freq > 0) || !isFin(vol) || !isFin(delay)) return
        this.sfx++
        const sr = this.ctx.sampleRate
        const buffer = this.ctx.createBuffer(1, Math.max(1, Math.floor(sr * duration)), sr)
        const data = buffer.getChannelData(0)
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
        const noise = this.ctx.createBufferSource(); noise.buffer = buffer
        const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = freq
        const gain = this.ctx.createGain()
        const t = this.ctx.currentTime + delay
        gain.gain.setValueAtTime(vol, t)
        gain.gain.exponentialRampToValueAtTime(0.01, t + duration)
        noise.connect(lp); lp.connect(gain); gain.connect(this.ctx.destination)
        noise.start(t)
    }

    // pan (-1..1, or null) tilts the sweep across the stereo field — opt-in:
    // callers that pass nothing keep the exact old graph (direct to destination),
    // so no other title's sound changes (same law as the ambience bus below).
    // delay (s, opt-in #1764 item 7 stage 4) offsets the whole sweep from
    // now — an echo lands after its first voice, not on top of it; 0 keeps
    // the exact old timing for every other title.
    playSweep(startFreq, endFreq, duration, type = 'triangle', vol = 0.1, pan = null, delay = 0) {
        if (this.muted || !this.ctx) return
        if (!(isFin(startFreq) && startFreq > 0) || !(isFin(endFreq) && endFreq > 0) || !(isFin(duration) && duration > 0) || !isFin(vol) || !isFin(delay)) return
        this.sfx++
        const osc = this.ctx.createOscillator()
        const gain = this.ctx.createGain()
        const t = this.ctx.currentTime + delay
        osc.type = type
        osc.frequency.setValueAtTime(startFreq, t)
        osc.frequency.linearRampToValueAtTime(endFreq, t + duration)
        gain.gain.setValueAtTime(vol, t)
        gain.gain.linearRampToValueAtTime(0.01, t + duration)
        osc.connect(gain)
        const pn = this._panner(pan, t, this.ctx.destination)
        if (pn) {
            gain.connect(pn)
        } else {
            gain.connect(this.ctx.destination)
        }
        osc.start(t); osc.stop(t + duration)
    }

    // ---- ambience bus (#1612 item 4) ----
    // A title's SUSTAINED world bed (wind, growls, a hum) can be routed through
    // one low-pass so a state change — Magic Carpet's veil — dulls the whole bed
    // at once. Opt-in: games that never call these still hit destination directly
    // (their one-shots are untouched), so this changes no other title's sound.
    ensureAmb() {
        if (!this.ctx) return null
        if (!this.ambFilter) {
            this.ambFilter = this.ctx.createBiquadFilter()
            this.ambFilter.type = 'lowpass'
            this.ambFilter.frequency.value = 20000 // wide open until something muffles it
            this.ambFilter.connect(this.ctx.destination)
        }
        return this.ambFilter
    }

    // Hold the ambience bus at a cutoff in Hz. setTargetAtTime gives a short,
    // click-free muffle/unmuffle rather than a hard jump at the veil's edge.
    setMuffle(cutoff) {
        if (!(cutoff > 0)) return
        const bus = this.ensureAmb()
        if (!bus) return
        this.ambTarget = cutoff
        this.ambFilter.frequency.setTargetAtTime(cutoff, this.ctx.currentTime, 0.08)
    }

    // pan is opt-in here too (#1764 item 7): the growl bed tilts to the
    // creature's side behind the veil's low-pass; null keeps the old graph.
    ambTone(freq, duration, type = 'square', vol = 0.1, delay = 0, pan = null) {
        if (this.muted || !this.ctx) return
        if (!(isFin(freq) && freq > 0) || !(isFin(duration) && duration > 0) || !isFin(vol) || !isFin(delay)) return
        const bus = this.ensureAmb()
        if (!bus) return
        if (this.ctx.state === 'suspended') this.ctx.resume()
        this.sfx++
        const t = this.ctx.currentTime + delay
        const osc = this.ctx.createOscillator()
        const gain = this.ctx.createGain()
        osc.type = type
        osc.frequency.setValueAtTime(freq, t)
        gain.gain.setValueAtTime(vol, t)
        gain.gain.exponentialRampToValueAtTime(0.01, t + duration)
        const pn = this._panner(pan, t, bus)
        if (pn) { osc.connect(gain); gain.connect(pn) }
        else { osc.connect(gain); gain.connect(bus) }
        osc.start(t); osc.stop(t + duration)
    }

    ambSweep(startFreq, endFreq, duration, type = 'triangle', vol = 0.1) {
        if (this.muted || !this.ctx) return
        if (!(isFin(startFreq) && startFreq > 0) || !(isFin(endFreq) && endFreq > 0) || !(isFin(duration) && duration > 0) || !isFin(vol)) return
        const bus = this.ensureAmb()
        if (!bus) return
        this.sfx++
        const osc = this.ctx.createOscillator()
        const gain = this.ctx.createGain()
        osc.type = type
        osc.frequency.setValueAtTime(startFreq, this.ctx.currentTime)
        osc.frequency.linearRampToValueAtTime(endFreq, this.ctx.currentTime + duration)
        gain.gain.setValueAtTime(vol, this.ctx.currentTime)
        gain.gain.linearRampToValueAtTime(0.01, this.ctx.currentTime + duration)
        osc.connect(gain); gain.connect(bus)
        osc.start(); osc.stop(this.ctx.currentTime + duration)
    }

    ambNoise(duration, vol = 0.2) {
        if (this.muted || !this.ctx) return
        if (!(isFin(duration) && duration > 0) || !isFin(vol)) return
        const bus = this.ensureAmb()
        if (!bus) return
        this.sfx++
        const bufferSize = this.ctx.sampleRate * duration
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate)
        const data = buffer.getChannelData(0)
        for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1
        const noise = this.ctx.createBufferSource(); noise.buffer = buffer
        const gain = this.ctx.createGain()
        gain.gain.setValueAtTime(vol, this.ctx.currentTime)
        gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + duration)
        noise.connect(gain); gain.connect(bus)
        noise.start()
    }

    // ---- persistent loop voice (#3135) ----
    // Opt-in law, same shape as the ambience bus: a title calls startLoopVoice
    // once and setLoopVoice every frame (or stopLoopVoice), and runs the loop
    // through the ambience bus so a muffle still dims it. Games that never call
    // it keep the exact old graph — nothing else changes.
    startLoopVoice(freq = 55, maxGain = 0.05) {
        if (!this.ctx) this.init()
        if (!this.ctx || this._loop) return !!this._loop
        if (this.ctx.state === 'suspended') this.ctx.resume()
        const bus = this.ensureAmb()
        if (!bus) return false
        const osc = this.ctx.createOscillator()
        const gain = this.ctx.createGain()
        osc.type = 'sawtooth'
        osc.frequency.setValueAtTime(Math.max(20, freq), this.ctx.currentTime)
        gain.gain.setValueAtTime(0, this.ctx.currentTime)
        osc.connect(gain)
        gain.connect(bus)
        osc.start()
        this._loop = { osc, gain, maxGain: Math.max(0, maxGain) }
        return true
    }

    setLoopVoice(freq, gain) {
        if (!this._loop || !this.ctx) return
        const t = this.ctx.currentTime
        const target = this.muted ? 0 : Math.max(0, Math.min(this._loop.maxGain, isFin(gain) ? gain : 0))
        this._loop.osc.frequency.setTargetAtTime(Math.max(20, isFin(freq) ? freq : 55), t, 0.06)
        this._loop.gain.gain.setTargetAtTime(target, t, 0.08)
    }

    stopLoopVoice() {
        if (!this._loop || !this.ctx) return
        const { osc, gain } = this._loop
        this._loop = null
        try {
            gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08)
            osc.stop(this.ctx.currentTime + 0.5)
            setTimeout(() => { try { osc.disconnect(); gain.disconnect() } catch { /* already gone */ } }, 700)
        } catch { /* already stopped */ }
    }

    // ---- rich engine voice (#3300 item 1) ----
    // The loop voice (#3135) is ONE raw saw — clean, but a motor at cruise is
    // never one oscillator. This sibling stacks two saws detuned ±9 cents (the
    // beating between them is the "two magnetos" thickening) behind a lowpass
    // whose openness the caller drives (setLoopEngine's `cut`), so loudness
    // AND brightness ride engine load the way the storm bed pairs both (#3272).
    // Still opt-in, still on the ambience bus: titles that never call it keep
    // the exact old graph — loopVoice is untouched, Skyward opts up.
    // setLoopEngine(freq, gain, cut, cents): `cents` shifts BOTH saws together
    // (keeping their ±9 gap), which is how a blade-pass wobble moves the whole
    // motor's pitch, not just its volume.
    startLoopEngine(freq = 55, maxGain = 0.05) {
        if (!this.ctx) this.init()
        if (!this.ctx || this._engine) return !!this._engine
        if (this.ctx.state === 'suspended') this.ctx.resume()
        const bus = this.ensureAmb()
        if (!bus) return false
        const t = this.ctx.currentTime
        const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(900, t)
        lp.Q.value = 0.7
        const gain = this.ctx.createGain()
        gain.gain.setValueAtTime(0, t)
        const mk = (cents) => {
            const o = this.ctx.createOscillator()
            o.type = 'sawtooth'
            o.frequency.setValueAtTime(Math.max(20, freq), t)
            o.detune.setValueAtTime(cents, t)
            o.connect(lp)
            o.start()
            return o
        }
        const oscA = mk(-9), oscB = mk(9)
        lp.connect(gain); gain.connect(bus)
        this._engine = { oscA, oscB, lp, gain, maxGain: Math.max(0, maxGain) }
        return true
    }

    setLoopEngine(freq, gain, cut, cents) {
        if (!this._engine || !this.ctx) return
        const t = this.ctx.currentTime
        const target = this.muted ? 0 : Math.max(0, Math.min(this._engine.maxGain, isFin(gain) ? gain : 0))
        const f = Math.max(20, isFin(freq) ? freq : 55)
        this._engine.oscA.frequency.setTargetAtTime(f, t, 0.06)
        this._engine.oscB.frequency.setTargetAtTime(f, t, 0.06)
        if (isFin(cut) && cut > 0) this._engine.lp.frequency.setTargetAtTime(cut, t, 0.06)
        if (isFin(cents)) {
            const c = Math.max(-1200, Math.min(1200, cents))
            this._engine.oscA.detune.setTargetAtTime(c - 9, t, 0.03)
            this._engine.oscB.detune.setTargetAtTime(c + 9, t, 0.03)
        }
        this._engine.gain.gain.setTargetAtTime(target, t, 0.08)
    }

    stopLoopEngine() {
        if (!this._engine || !this.ctx) return
        const { oscA, oscB, lp, gain } = this._engine
        this._engine = null
        try {
            gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08)
            oscA.stop(this.ctx.currentTime + 0.5)
            oscB.stop(this.ctx.currentTime + 0.5)
            setTimeout(() => { try { oscA.disconnect(); oscB.disconnect(); lp.disconnect(); gain.disconnect() } catch { /* already gone */ } }, 700)
        } catch { /* already stopped */ }
    }

    // ---- persistent loop-noise bed (#3272) ----
    // The loop voice's sibling for weather: rain, surf and waterfall beds are
    // filtered noise, not tones. Same opt-in law — titles that never call it
    // keep every other title's graph untouched — and it rides the ambience bus
    // so a muffle dims it with the rest of the world. The buffer is long
    // (2.4 s) and lowpassed, so the loop seam reads as another gust, not a
    // click. setLoopNoise(gain, cutoff) per frame: depth opens the bed's
    // loudness AND brightness at once, which is how real rain announces a core.
    startLoopNoise(maxGain = 0.06) {
        if (!this.ctx) this.init()
        if (!this.ctx || this._noise) return !!this._noise
        if (this.ctx.state === 'suspended') this.ctx.resume()
        const bus = this.ensureAmb()
        if (!bus) return false
        const sr = this.ctx.sampleRate
        const buffer = this.ctx.createBuffer(1, Math.floor(sr * 2.4), sr)
        const data = buffer.getChannelData(0)
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
        const src = this.ctx.createBufferSource(); src.buffer = buffer; src.loop = true
        const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 300
        const gain = this.ctx.createGain()
        gain.gain.setValueAtTime(0, this.ctx.currentTime)
        src.connect(lp); lp.connect(gain); gain.connect(bus)
        src.start()
        this._noise = { src, lp, gain, maxGain: Math.max(0, maxGain) }
        return true
    }

    setLoopNoise(gain, cutoff) {
        if (!this._noise || !this.ctx) return
        const t = this.ctx.currentTime
        const target = this.muted ? 0 : Math.max(0, Math.min(this._noise.maxGain, Number.isFinite(gain) ? gain : 0))
        this._noise.gain.gain.setTargetAtTime(target, t, 0.12)
        if (Number.isFinite(cutoff) && cutoff > 0) this._noise.lp.frequency.setTargetAtTime(cutoff, t, 0.12)
    }

    stopLoopNoise() {
        if (!this._noise || !this.ctx) return
        const { src, lp, gain } = this._noise
        this._noise = null
        try {
            gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.12)
            src.stop(this.ctx.currentTime + 0.8)
            setTimeout(() => { try { src.disconnect(); lp.disconnect(); gain.disconnect() } catch { /* already gone */ } }, 1000)
        } catch { /* already stopped */ }
    }

    // #7846: liveness checks for the beds. stopMusic() (and the fanfare/
    // death stingers that call it) stops the wind bed — a title that runs a
    // music track beside a wind bed needs to notice and re-assert it.
    hasNoiseBed() { return !!this._noise }

    // ---- persistent wind-rush bed (#3300 item 3) ----
    // The loop-noise bed's sibling for AIR rather than rain: a glider is
    // motorless, but absolute silence reads as a dead mixer, not as honesty.
    // This is the same filtered-noise graph on its own slot, so a hull can
    // hear the wind AND the storm core at once — the storm bed never yields
    // its voice. Same opt-in law; nothing else's graph changes. The buffer is
    // the same long 2.4 s seam (a re-seam reads as a gust), and setLoopWind
    // opens loudness + brightness together: faster air rushes louder AND hissier.
    startLoopWind(maxGain = 0.03) {
        if (!this.ctx) this.init()
        if (!this.ctx || this._wind) return !!this._wind
        if (this.ctx.state === 'suspended') this.ctx.resume()
        const bus = this.ensureAmb()
        if (!bus) return false
        const sr = this.ctx.sampleRate
        const buffer = this.ctx.createBuffer(1, Math.floor(sr * 2.4), sr)
        const data = buffer.getChannelData(0)
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
        const src = this.ctx.createBufferSource(); src.buffer = buffer; src.loop = true
        const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 320
        const gain = this.ctx.createGain()
        gain.gain.setValueAtTime(0, this.ctx.currentTime)
        src.connect(lp); lp.connect(gain); gain.connect(bus)
        src.start()
        this._wind = { src, lp, gain, maxGain: Math.max(0, maxGain) }
        return true
    }

    setLoopWind(gain, cutoff) {
        if (!this._wind || !this.ctx) return
        const t = this.ctx.currentTime
        const target = this.muted ? 0 : Math.max(0, Math.min(this._wind.maxGain, Number.isFinite(gain) ? gain : 0))
        this._wind.gain.gain.setTargetAtTime(target, t, 0.12)
        if (Number.isFinite(cutoff) && cutoff > 0) this._wind.lp.frequency.setTargetAtTime(cutoff, t, 0.12)
    }

    stopLoopWind() {
        if (!this._wind || !this.ctx) return
        const { src, lp, gain } = this._wind
        this._wind = null
        try {
            gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.12)
            src.stop(this.ctx.currentTime + 0.8)
            setTimeout(() => { try { src.disconnect(); lp.disconnect(); gain.disconnect() } catch { /* already gone */ } }, 1000)
        } catch { /* already stopped */ }
    }

    hasWindBed() { return !!this._wind }

    // ---- persistent tyre-squeal bed (#13319) ----
    // The loop-noise bed's sibling for RUBBER rather than weather or air: a
    // tyre screech is narrow-band NOISE — a bandpass, not a lowpass — so the
    // bed gets its own slot instead of borrowing the rain/air graphs, and it
    // never yields the engine's voice (the storm bed's law, one bed higher).
    // Same opt-in law: titles that never call it keep every other title's
    // graph untouched, and it rides the ambience bus so a muffle dims it with
    // the rest of the world. setLoopSqueal(gain, center, q) per frame:
    // OUT RUN's corner law (squealVoice.js) drives all three — loudness is
    // the cornering load, the centre climbs as the tyres bite harder, Q stays
    // a narrow screaming band. The buffer is the same long 2.4 s seam (a
    // re-seam reads as another gust, not a click).
    startLoopSqueal(maxGain = 0.05) {
        if (!this.ctx) this.init()
        if (!this.ctx || this._squeal) return !!this._squeal
        if (this.ctx.state === 'suspended') this.ctx.resume()
        const bus = this.ensureAmb()
        if (!bus) return false
        const sr = this.ctx.sampleRate
        const buffer = this.ctx.createBuffer(1, Math.floor(sr * 2.4), sr)
        const data = buffer.getChannelData(0)
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
        const src = this.ctx.createBufferSource(); src.buffer = buffer; src.loop = true
        const bp = this.ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1500; bp.Q.value = 9
        const gain = this.ctx.createGain()
        gain.gain.setValueAtTime(0, this.ctx.currentTime)
        src.connect(bp); bp.connect(gain); gain.connect(bus)
        src.start()
        this._squeal = { src, bp, gain, maxGain: Math.max(0, maxGain) }
        return true
    }

    setLoopSqueal(gain, center, q) {
        if (!this._squeal || !this.ctx) return
        const t = this.ctx.currentTime
        const target = this.muted ? 0 : Math.max(0, Math.min(this._squeal.maxGain, Number.isFinite(gain) ? gain : 0))
        this._squeal.gain.gain.setTargetAtTime(target, t, 0.10)
        if (Number.isFinite(center) && center > 0) this._squeal.bp.frequency.setTargetAtTime(center, t, 0.10)
        if (Number.isFinite(q) && q > 0) this._squeal.bp.Q.setTargetAtTime(q, t, 0.10)
    }

    stopLoopSqueal() {
        if (!this._squeal || !this.ctx) return
        const { src, bp, gain } = this._squeal
        this._squeal = null
        try {
            gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.10)
            src.stop(this.ctx.currentTime + 0.8)
            setTimeout(() => { try { src.disconnect(); bp.disconnect(); gain.disconnect() } catch { /* already gone */ } }, 1000)
        } catch { /* already stopped */ }
    }

    hasSquealBed() { return !!this._squeal }

    // ---- music engine (lookahead scheduler) ----
    _note(freq, t, dur, type = 'square', vol = 0.5, vib = null) {
        if (!this.ctx || !this.musicGain) return
        if (!(isFin(freq) && freq > 0) || !isFin(t) || !(isFin(dur) && dur > 0) || !(isFin(vol) && vol > 0)) return
        const o = this.ctx.createOscillator()
        const g = this.ctx.createGain()
        o.type = type
        o.frequency.setValueAtTime(freq, t)
        g.gain.setValueAtTime(0.0001, t)
        g.gain.exponentialRampToValueAtTime(vol, t + 0.01)
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
        o.connect(g); g.connect(this.musicGain)
        // optional slow pitch wobble (setMusicVibrato): a sine LFO on detune,
        // born and stopped with this note — callers that pass nothing keep the
        // exact old graph (the same opt-in law as the pan and ambience buses).
        if (vib && isFin(vib.hz) && isFin(vib.cents)) {
            const lfo = this.ctx.createOscillator()
            lfo.type = 'sine'; lfo.frequency.value = vib.hz
            const lg = this.ctx.createGain(); lg.gain.value = vib.cents
            lfo.connect(lg); lg.connect(o.detune)
            lfo.start(t); lfo.stop(t + dur + 0.02)
        }
        o.start(t); o.stop(t + dur + 0.02)
    }

    startMusic(track) {
        if (!this.ctx) this.init()
        const P = MUSIC[track]
        if (!P) return
        if (this.music && this.music.track === track && this.music.playing) return
        this.stopMusic()
        this.music = { track, step: 0, nextTime: this.ctx.currentTime + 0.06, stepDur: P.step, playing: true, vibrato: null, lift: 0, floor: 1 }
        if (this.pendingStep) { this.music.stepDur = this.pendingStep; this.pendingStep = null }
        this.music.timer = setInterval(() => this._schedule(), 25)
    }

    // Change the step duration (seconds) of the playing track, or stage one
    // for the next startMusic of any track. The NES speeds its music up with
    // the level; this is the seam that lets a title do the same.
    setMusicStep(sec) {
        if (!(sec > 0)) return
        if (this.music && this.music.playing) this.music.stepDur = sec
        else this.pendingStep = sec
    }

    // #11090: the bed's intensity level (0..1) — SSX1's soundtrack "adjusts
    // the intensity of the background music based on the player's current
    // performance" (Wikipedia, SSX 2000), with the instrument/vocal layers
    // shifting on big air (GameZero/GameSpot reviews of the time). Opt-in
    // like `mid` (#3336): a track without a `lift` array schedules
    // byte-identically to before, and level 0 never schedules the layer.
    // Audio-only — no render cost, so it is LITE-safe by construction.
    setMusicLift(level) {
        if (!(level >= 0)) return
        if (this.music && this.music.playing) this.music.lift = Math.min(1, level)
    }

    // #11433: the bass-floor gate — 0 keeps the bass line alone (SSX1's mix
    // "drops elements out, keeping the bass line" on a bail), 1 is the full
    // mix. The game side eases it every frame; this only books the value onto
    // the playing bed, same opt-in law as setMusicLift.
    setMusicFloor(level) {
        if (!(level >= 0)) return
        if (this.music && this.music.playing) this.music.floor = Math.min(1, level)
    }

    _perc(v, t) {
        if (!this.ctx || !this.musicGain) return
        if (v === 1) {
            const o = this.ctx.createOscillator()
            const g = this.ctx.createGain()
            o.type = 'sine'
            o.frequency.setValueAtTime(160, t)
            o.frequency.exponentialRampToValueAtTime(55, t + 0.09)
            g.gain.setValueAtTime(0.5, t)
            g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12)
            o.connect(g); g.connect(this.musicGain)
            o.start(t); o.stop(t + 0.14)
        } else if (v === 2) {
            const dur = 0.04
            const buffer = this.ctx.createBuffer(1, Math.floor(this.ctx.sampleRate * dur), this.ctx.sampleRate)
            const d = buffer.getChannelData(0)
            for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length)
            const src = this.ctx.createBufferSource(); src.buffer = buffer
            const hp = this.ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 2500
            const g = this.ctx.createGain(); g.gain.value = 0.22
            src.connect(hp); hp.connect(g); g.connect(this.musicGain)
            src.start(t)
        }
    }

    _schedule() {
        const m = this.music
        if (!m || !m.playing || !this.ctx) return
        const P = MUSIC[m.track]
        // #11433: at floor 0 the mix keeps the bass line alone (SSX1's law);
        // the other layers stay silent. Notes are SKIPPED at schedule time
        // rather than ramped to 0 — an exponential ramp from 0 is illegal, and
        // skipping keeps the grid byte-identical (nextTime advances either way).
        const full = m.floor > 0.02
        while (m.nextTime < this.ctx.currentTime + 0.12) {
            const i = m.step % P.lead.length
            const ln = P.lead[i]
            if (ln && full) this._note(f(ln), m.nextTime, m.stepDur * 0.9, 'square', 0.5, m.vibrato)
            const bn = P.bass && P.bass[i]
            if (bn) this._note(f(bn), m.nextTime, m.stepDur * 1.1, 'triangle', 0.6)
            // #3336: optional fourth voice — a mid-register line for bands a
            // phone speaker can carry. Opt-in like bass/perc: tracks without
            // `mid` schedule byte-identically to before.
            const mn = P.mid && P.mid[i]
            if (mn && full) this._note(f(mn), m.nextTime, m.stepDur * 1.1, 'square', 0.3)
            // #11090: optional intensity layer — rides the SAME grid pulse as
            // every other voice (the pulse law: a cue fires on the bed's grid,
            // never off it), scaled by the bed's lift level.
            const lv = P.lift && P.lift[i]
            if (lv && full && m.lift > 0) this._note(f(lv), m.nextTime, m.stepDur * 1.1, 'triangle', 0.22 * m.lift)
            const pv = P.perc && P.perc[i]
            if (pv && full) this._perc(pv, m.nextTime)
            m.nextTime += m.stepDur
            m.step++
        }
    }

    stopMusic() {
        this.stopLoopVoice()
        this.stopLoopEngine() // #3300 — a fanfare outranks the motor too
        this.stopLoopWind()
        this.stopLoopSqueal() // #13319 — and the screech too
        if (this.music) { if (this.music.timer) clearInterval(this.music.timer); this.music.playing = false; this.music = null }
        // the held level belongs to the bed that just stopped — a later title
        // must never inherit another game's swell
        this.musicScale = 1
        if (this.musicGain && !this.muted) this.musicGain.gain.setTargetAtTime(MUSIC_BUS, this.ctx.currentTime, 0.02)
    }

    playFanfare() {
        this.stopMusic()
        if (!this.ctx) this.init()
        const t = this.ctx.currentTime
        const seq = [72, 76, 79, 84, 83, 79, 84]
        seq.forEach((n, k) => this._note(f(n), t + k * 0.11, 0.16, 'square', 0.5))
        this._note(f(88), t + seq.length * 0.11, 0.5, 'square', 0.5)
        this._note(f(52), t + seq.length * 0.11, 0.5, 'triangle', 0.6)
    }

    playDeath() {
        this.stopMusic()
        if (!this.ctx) this.init()
        const t = this.ctx.currentTime
        const seq = [72, 67, 63, 60, 55]
        seq.forEach((n, k) => this._note(f(n), t + k * 0.1, 0.16, 'square', 0.45))
    }

    // ---- verification hooks ----
    _musicState() { return { playing: !!(this.music && this.music.playing), track: this.music && this.music.track, step: this.music && this.music.step, stepDur: this.music && this.music.playing ? this.music.stepDur : null, ctx: this.ctx && this.ctx.state, level: this.musicScale, vib: this.music ? this.music.vibrato : null, floor: this.music ? this.music.floor : 1 } }
    // #7846 round-5: the loop beds' live state — wind and carve noise are
    // continuous voices now, so a check can prove they start with the run
    // and stop with pause/finish instead of trusting burst scheduling.
    _loopState() {
        const gv = (n) => (n ? n.gain.gain.value : null)
        return {
            wind: this._wind ? { gain: gv(this._wind), cut: this._wind.lp.frequency.value } : null,
            noise: this._noise ? { gain: gv(this._noise), cut: this._noise.lp.frequency.value } : null,
        }
    }
    // #3052 MIX measurement: the bus spectrum at finer resolution than the peak
    // tap's 256-point grid (a second, lazily-built analyser on musicGain — a
    // tap has no side effect on the signal, so no game's sound moves; built only
    // when a check asks, like the amb bus is built only when a title muffles).
    _spectrum() {
        if (!this.ctx || !this.musicGain) return null
        if (!this.spectrumAnalyser) {
            this.spectrumAnalyser = this.ctx.createAnalyser()
            this.spectrumAnalyser.fftSize = 2048
            this.spectrumAnalyser.smoothingTimeConstant = 0.8
            this.musicGain.connect(this.spectrumAnalyser)
        }
        const d = new Float32Array(this.spectrumAnalyser.frequencyBinCount)
        this.spectrumAnalyser.getFloatFrequencyData(d)
        return { binHz: this.ctx.sampleRate / this.spectrumAnalyser.fftSize, db: Array.from(d) }
    }
    // The BUS GAIN's live value — the automation target is `musicScale`, but a
    // duck/resume rides setTargetAtTime, so a check can watch the trajectory and
    // prove the step-back is a slope, not a splice (a click is a sample jump).
    _musicGainLevel() { return this.musicGain ? this.musicGain.gain.value : null }
    _peak() {
        if (!this.analyser) return 0
        const d = new Uint8Array(this.analyser.fftSize)
        this.analyser.getByteTimeDomainData(d)
        let p = 0
        for (let i = 0; i < d.length; i++) p = Math.max(p, Math.abs(d[i] - 128))
        return p
    }
}

export const audioController = new AudioController()

// #1130 — DEV-only readback of the one-shot SFX counter for the juice audit.
// Optional chain keeps `import.meta.env` off the Node import path (popcheck,
// qbertcheck and friends import this module in plain Node, where it is absent).
if (typeof window !== 'undefined' && import.meta.env?.DEV) {
    window.__audioSfx = () => audioController.sfx
    // #1612 item 4 — the cutoff the ambience bus is being held at (null until a
    // title muffles something), so a browser check can see the veil take the bed.
    window.__audioMuffle = () => audioController.ambTarget
    // #3052 — the mix readback: bus spectrum (fine bins, dBFS at the destination
    // since musicGain is post-bus) and the live gain automation value.
    // #3336: + t — the audio clock, so a check can tell a stalled audio thread
    // from a silent bed (a stalled thread fakes silence in the spectrum).
    window.__audioMix = () => ({ ...(audioController._spectrum() || { binHz: null, db: [] }), gain: audioController._musicGainLevel(), peak: audioController._peak(), t: audioController.ctx && audioController.ctx.currentTime, st: audioController.ctx && audioController.ctx.state })
}
