// ── rival ghost (#3941 slice 6): the park races its own record ─────────────
// Every run gets a translucent rival riding the target line — your stored
// all-time record, else this visit's best, else the witness bot's recited
// line. The ghost is NOT part of the player sim: it is a second sim instance
// the cabinet re-steps from the target line's own seed + pad log (the exact
// #3225 replay grammar), so the player's hash, pins, waiting lines and share
// codes are untouched — and the rival can never lie about what it skated,
// because it IS the recorded line, re-lived tick for tick.
//
// Pure module: no DOM, no three.js, no randomness beyond sim.js's seeded rng.

import { makeGame, step, stateOf, packIn, unpackIn, applyRig } from './sim.js'
import { makeBot, botPad } from './planner.js'

/** Fixed seed for the witness-bot fallback rival — every plaza without a
 *  record is haunted by the SAME pro line, and grindcheck pins its score to
 *  the witness pin (19280), so the fallback can't drift into friendlier or
 *  crueler territory unnoticed. */
export const RIVAL_SEED = 0x6C1

/** Recite the planner's line into a pad log — the fallback rival. Same call
 *  shape grindcheck's witness drive uses (botPad(stateOf(s), bot)), so the
 *  ghost's line is provably the graded witness line, byte for byte. */
export function makeBotLine(seed = RIVAL_SEED) {
    const s = makeGame(seed, 'run'); s.phase = 'play'
    const bot = makeBot()
    const log = []
    while (!s.done && log.length < 120 * 60 + 600) {
        const p = botPad(stateOf(s), bot)
        log.push(packIn(p))
        step(s, p); s.events.length = 0
    }
    return { seed, log, score: s.score, letters: Object.keys(s.letters).length, won: !!s.won }
}

/** Arm the rival sim for a recorded line (#9561 — the rig rides the wire).
 *  The record's rig is applied at arm time, so the ghost re-lives the record
 *  on the same body it recorded on: #7970's law is that the rider's stance
 *  MULTIPLIES the gear rig (pop/roll/land), and a ghost on a default body
 *  races physics the record never rode. A record with no rig (v1 banks, the
 *  witness recital) arms barefoot — applyRig's floor — byte-identical to
 *  slice 6's bare sim. The arm is the whole door: makeGame + play phase +
 *  the rig, in that order, so the ghost's first stepped tick already reads
 *  the record's stance. */
export function armRival(seed, stage = 0, rig) {
    const s = makeGame(seed, 'run', stage)
    s.phase = 'play'
    if (rig) applyRig(s, rig)
    return s
}

/** Re-live a recorded line and report its race facts. The cabinet tracks the
 *  ghost live (it re-steps the log itself), but grindcheck uses this to PROVE
 *  the re-sim identity: same seed + same pads ⇒ same score, same letters, and
 *  the same tick on which S-K-A-T-E closed. A ghost that raced differently from
 *  the record was never a ghost.
 *  #3941 slice 7: pass the record's stage so the ghost re-lives the tour money
 *  it actually earned — a stage-2 record re-run under stage-0 rules would race
 *  a lower score than the one it recorded. Omitted/old banks mean stage 0,
 *  which is byte-identical to slice 6's behaviour.
 *  #9561: pass the record's rig so the re-live rides the body the pads were
 *  recorded on — the identity law extends to rigged records (a barefoot
 *  re-live of rigged pads is a different line, not the record). Omitted rig
 *  means barefoot — byte-identical to the pre-#9561 shape. */
export function raceFrom(seed, log, stage = 0, rig) {
    const s = armRival(seed, stage, rig)
    let allTick = null
    for (let i = 0; i < log.length && s.phase === 'play'; i++) {
        step(s, unpackIn(log[i])); s.events.length = 0
        if (allTick === null && Object.keys(s.letters).length === 5) allTick = s.tick
    }
    return { seed, ticks: s.tick, score: s.score, letters: Object.keys(s.letters).length, won: !!s.won, allTick }
}

/** The verdict law (#3941 slice 6): two ways to win the race — outscoring the
 *  rival, or landing all five letters strictly faster (an allTick of null means
 *  the rival never completed S-K-A-T-E, which the player's completion beats by
 *  definition). Total: every pair resolves to exactly one verdict, and a tie is
 *  a tie — the chip may never flatter the player. */
export function raceVerdict(p, r) {
    const byScore = p.score > r.score
    const bySpeed = p.allTick !== null && (r.allTick === null || p.allTick < r.allTick)
    if (byScore && bySpeed) return 'YOU WON BOTH — SCORE AND SPEED'
    if (byScore) return 'YOU OUTSCORED THE RIVAL'
    if (bySpeed) return 'YOU FINISHED S-K-A-T-E FIRST'
    if (p.score === r.score && p.letters === r.letters) return 'DEAD HEAT — YOU TIED'
    return 'THE RIVAL LEADS'
}

/** The live race read (#3941 slice 182 — THE RACE READS): raceVerdict only
 *  fires at the buzzer; the chip wants the race situation NOW, on the same
 *  two axes the verdict pays out — money first, the word (S-K-A-T-E letters)
 *  as tie-break. Lexicographic and honest: AHEAD only when the player
 *  strictly leads an axis (score decides first), BEHIND when money trails —
 *  letters never flatter it, because the word axis is not decisive until the
 *  buzzer — and EVEN when nothing separates them. Pure arithmetic over the
 *  same facts shape raceVerdict takes; it never touches the sim. */
export function raceDelta(p, r) {
    const scoreDelta = p.score - r.score
    const lettersDelta = p.letters - r.letters
    const lead = scoreDelta > 0 ? 'AHEAD'
        : scoreDelta < 0 ? 'BEHIND'
        : lettersDelta > 0 ? 'AHEAD'
        : lettersDelta < 0 ? 'BEHIND'
        : 'EVEN'
    return { scoreDelta, lettersDelta, lead }
}

/** The chip's delta voice (#3941 slice 182; #10633 — the words a stranger
 *  reads): the read as plain words — money first (`150 AHEAD` / `80 BEHIND`),
 *  the word breaking a money tie (`1 LETTER AHEAD` / `2 LETTERS BEHIND`), and
 *  a dead heat saying so (`EVEN`). The words only point where the facts point:
 *  the chip can never flatter the player. */
export function raceReadText(rd) {
    if (rd.lead === 'EVEN') return 'EVEN'
    const word = rd.lead === 'AHEAD' ? 'AHEAD' : 'BEHIND'
    if (rd.scoreDelta !== 0) return `${Math.abs(rd.scoreDelta)} ${word}`
    const n = Math.abs(rd.lettersDelta)
    return `${n} ${n === 1 ? 'LETTER' : 'LETTERS'} ${word}`
}

// ── #3941 slice 183 — THE PACE VOICE ───────────────────────────────────────
// Slice 182's delta is a SNAPSHOT: it says where the race stands this
// instant, never how fast the gap is moving. The pace voice reads the rate —
// the money-axis delta's drift per second over a tick-stamped window the
// cabinet trims. The word is a function of the rate's sign ALONE, never of
// the lead: gaining ground while behind says GAINING (a fact, not a claim),
// and losing ground while ahead says FALLING BACK (a warning, not a flatter).
// The chip can never claim a race it is not in — the arrows and the colour
// still carry the lead; the pace only ever says which way the race is moving.

/** The pace window (ticks at the sim's 60 Hz clock): the ring's reach. */
export const PACE_WINDOW = 360
/** The minimum span before the voice speaks (ticks): half the window. Less
 *  history than this is silence — the chip never guesses a pace. */
export const PACE_MIN_SPAN = 180
/** The deadband (points per second): |rate| under this reads STEADY. Money
 *  pays in chunks, so a window that caught one side's trick and the other's
 *  quiet genuinely moves; a window where both sides skim reads steady.
 *  DERIVED from the trick economy (#5840 — the old 8 was a feel number that
 *  hid the quanta it was meant to filter): the floor quantum (Manual, 30)
 *  paid ALONE in one window moves the delta at 30·60/360 = 5.0 pts/s, and
 *  the spark class tops out at the grind grab spark — 12 × the lipPay
 *  ceiling = 24 → 4.0 pts/s alone. The deadband sits between them: every
 *  trick speaks, every lone skim stays quiet — 4 is the only integer the
 *  economy allows, and grindcheck derives the band (MUT=pacedead proves
 *  the teeth). */
export const PACE_DEADBAND = 4
/** The WORD axis's deadband (letters per second): ZERO, by law — the word
 *  pays in discrete landings, not chunks: a single S-K-A-T-E landing inside
 *  the window moved the race, so any drift at all is motion, and the voice
 *  says so (derived from the axis quantum, not a feel call). The two axes
 *  calibrate differently because they PAY differently — that difference is
 *  the law, and grindcheck pins both. */
export const PACE_DEADBAND_L = 0

/** The pace read (#3941 slice 183; #3941 slice 184 taught it a deadband): the
 *  delta's rate over a window of {tick, delta} samples (ascending, oldest
 *  first — the cabinet pushes one per sim tick and trims to PACE_WINDOW).
 *  Returns `{ word, rate }` — rate per second, rounded to a tenth — or null
 *  when the history is too thin to speak (fewer than two samples, or a span
 *  under PACE_MIN_SPAN). The default deadband is the money axis's; the word
 *  axis passes PACE_DEADBAND_L (zero) — the additive parameter leaves every
 *  slice-183 caller byte-identical. Pure arithmetic over frozen samples: the
 *  same window answers the same pace forever, and it never touches the sim. */
export function paceRead(win, deadband = PACE_DEADBAND) {
    if (!win || win.length < 2) return null
    const first = win[0], last = win[win.length - 1]
    const span = last.tick - first.tick
    if (span < PACE_MIN_SPAN) return null
    const rate = (last.delta - first.delta) / (span / 60)
    const word = rate > deadband ? 'GAINING'
        : rate < -deadband ? 'FALLING BACK'
        : 'STEADY'
    return { word, rate: Math.round(rate * 10) / 10 }
}

/** The deciding axis (#3941 slice 184 — THE PACE HEARS THE WORD): slice 182's
 *  own order, lifted out of the chip and onto the voice — money decides
 *  first, the word breaks a money tie. The pace read listens to the DECIDING
 *  axis: when the money deltas differ at all, the money ring speaks; when
 *  they tie, the word ring speaks. The voice never picks an axis by loudness
 *  (a letters surge can't outshout a money gap) and never averages the two —
 *  a mean would let one axis flatter the other, and the chip can never claim
 *  a race it is not in. */
export function paceAxis(scoreDelta) {
    return scoreDelta !== 0 ? 'money' : 'word'
}

// ── #3941 slice 185 — THE PACE SPEAKS IN TONE ───────────────────────────────
// Slice 183 gave the chip a voice that PAINTS a word; slice 184 taught it to
// hear both axes. The word still changed in silence. This rung gives the sign
// a voice of its own: when the spoken word TURNS — GAINING to FALLING BACK or
// back — the race calls it. A turn is a fact about the race's motion, never a
// claim about the lead: slice 182's colour law stands (the lead owns the
// colour), and the tone only ever says which way the race is moving. The
// tracker follows the SPOKEN word regardless of axis — the player hears ONE
// chip voice, and an axis handover where the word turns is still a turn.

/** The refractory (ticks): a third of the window, DERIVED from it — not a
 *  new feel number. The call can fire at most once per third of the history
 *  the voice reads, so a rate wobbling near the deadband can never
 *  machine-gun the tone. */
export const PACE_FLIP_CD = PACE_WINDOW / 3

/** The turn law: a turn is a DIRECT GAINING↔FALLING BACK change. STEADY is
 *  not a direction — a pass through the middle is two non-turns — and the
 *  same word is not a change. Silence (null) is not a word: the first word
 *  after a thin window never "turns" into anything. */
export function paceFlipTurn(prev, next) {
    if (prev === next) return false
    return (prev === 'GAINING' && next === 'FALLING BACK') ||
        (prev === 'FALLING BACK' && next === 'GAINING')
}

/** The flip state machine — pure: takes the tracker, answers `{ fire, tracker }`
 *  with a NEW tracker, and never mutates its inputs (frozen in, frozen out;
 *  the same state answers the same way forever).
 *  - `spoken` null (thin window, rival done, chip hidden) RESETS the tracker:
 *    a paused, replayed or finished chip never carries a stale turn.
 *  - The tracker follows the spoken word even on SUPPRESSED turns, so a
 *    wobble never machine-guns — and the next real turn past the refractory
 *    still fires, from the word the wobble settled on.
 *  - Fire only when the turn is direct AND `tick - lastFlipTick >= PACE_FLIP_CD`
 *    (the first turn of a run has no last call, so it fires at once). */
export function paceFlipStep(tracker, spoken, tick) {
    const prev = tracker || { word: null, lastFlipTick: null }
    if (!spoken) return { fire: null, tracker: { word: null, lastFlipTick: null } }
    const turn = paceFlipTurn(prev.word, spoken.word)
    const ready = prev.lastFlipTick === null || tick - prev.lastFlipTick >= PACE_FLIP_CD
    if (turn && ready) {
        return { fire: { tick, from: prev.word, to: spoken.word, rate: spoken.rate }, tracker: { word: spoken.word, lastFlipTick: tick } }
    }
    return { fire: null, tracker: { word: spoken.word, lastFlipTick: prev.lastFlipTick } }
}
