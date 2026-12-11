// ── THE FLOW STATE (#3941 slice 186): the ride gets a verdict of its own ───
// Momentum is kept (slices 29/31/33/49/139), displayed (158/167) and bought
// via dare kicks (155) — but speed never SCORES, and the run has no arc: a
// fast clean line sounds and looks the same as a cold start, so the player
// never gets told the ride is getting good (#3406: "i kinda stall out").
// The witness line proves the geometry is fine (seed 7: 19530 pts, 8.03 m/s
// mean, 33.7% of ticks ≥9 m/s) — the gap is the READ. This module is that
// read: flow is the ride's own state — speed carried through a clean line —
// and the chip, the bed and the call all speak off ONE law, so nothing the
// player sees can claim a flow the sim isn't carrying.
//
// The law is honest by construction like every law here: it reads the SAME
// bytes the economy pays by (s.speed — the carried speed the landing law
// holds; s.chain — the LIVE line at stake the bank law commits; s.phase —
// the ride's own state), it never touches the sim, and a downed board
// carries no flow at all (the phase gate is structural, not a modifier).
// Pure module: no DOM, no three.js, no randomness.

import { RAIL_FAST } from './sim.js'

/** The flow band's floor (m/s): below this the board is WORKING, not
 *  flowing — the cruise band's top end. A standing rider and a pump-built
 *  one both read cold; the chip stays home and the bed sits at cruise. */
export const FLOW_SPEED_LO = 5.5

/** The flow band's ceiling (m/s): DERIVED — the band saturates exactly
 *  where the rail's juice saturates (RAIL_FAST), one landmark, not two.
 *  Top-of-band speed is a full speed axis; the chain axis lifts it the
 *  rest of the way (the weights below are the law's own split). */
export const FLOW_SPEED_HI = RAIL_FAST

/** The axis weights — the law's split, and they sum to 1: speed is the BODY
 *  of the flow (0.6), the line at stake is the LIFT (0.4). A fast line with
 *  no tricks reads HOT on speed alone (the momentum fantasy — #3406's ask);
 *  a slow technical line reads WARM (tricks without momentum are tricks —
 *  the chain chip and the ladder already celebrate those). The split is
 *  never averaged away: one axis can't flatter the other. */
export const FLOW_SPEED_W = 0.6
export const FLOW_CHAIN_W = 0.4

/** The chain axis saturates here: THREE tricks is a line (FLOW_CHAIN_AT of
 *  the live chain — the same array the bank law commits and the mult law
 *  counts). A line of one is a trick; a line of three is a flow. */
export const FLOW_CHAIN_AT = 3

/** The tier thresholds: the chip speaks from FLOW_CHIP_AT (a cold start is
 *  silence — the chip never nags), WARM→HOT at FLOW_T2, HOT→REDLINE at
 *  FLOW_T3. Strict boundaries: the value ON the threshold wears the higher
 *  tier (the law's edges are the law's). */
export const FLOW_CHIP_AT = 0.35
export const FLOW_T2 = 0.6
export const FLOW_T3 = 0.85

/** The tier words — index IS the tier, total like the read: COLD is the
 *  silence the chip hides behind, the other three are what the chip says. */
export const FLOW_TIERS = ['COLD', 'WARM', 'HOT', 'REDLINE']

/** The refractory (ticks at the sim's 60 Hz clock): three-quarters of a
 *  second. The bank cycle is CHAIN_BANK_T = 0.6 s (36 ticks), so a tier
 *  wobble near a boundary — the chain axis drops when a line banks — can
 *  never machine-gun the call, and the next real rise past the window still
 *  fires from wherever the wobble settled (the slice-185 lesson, verbatim). */
export const FLOW_CALL_CD = 45

/** #6045 item 3 (slice 201) — the resume echo's honest life, in world
 *  seconds. The resume beat re-states the run you carried: the chip glows
 *  the carried tier for this long, then falls silent again. It is a
 *  RE-STATEMENT, not a call: it never fires flowCallStep, never touches
 *  flowCallN — the voice law keeps its word (one call per real rise). */
export const FLOW_ECHO_T = 2.6

/** The flow read: the ride's state, NOW. Speed axis × the law's split, the
 *  chain axis lifting it, rounded to the hundredth the chip and the contract
 *  both wear. Returns `{ flow, tier }` — flow 0..1, tier 0..3 (FLOW_TIERS'
 *  index). The phase gate is structural: menu, tumble and over carry NO
 *  flow (a downed board is not flowing), and junk answers the same silence
 *  (non-finite speed reads the floor, a missing chain reads cold). It reads
 *  the sim's own bytes and never writes one — the same state answers the
 *  same flow forever. */
export function flowRead(s) {
    if (!s || s.phase !== 'play') return { flow: 0, tier: 0 }
    const sp = Math.max(0, Math.min(FLOW_SPEED_HI, isFinite(s.speed) ? s.speed : 0))
    const speedAxis = Math.max(0, (sp - FLOW_SPEED_LO) / (FLOW_SPEED_HI - FLOW_SPEED_LO))
    const chainAxis = Math.min(1, Math.max(0, (s.chain ? s.chain.length : 0)) / FLOW_CHAIN_AT)
    const flow = Math.round((FLOW_SPEED_W * speedAxis + FLOW_CHAIN_W * chainAxis) * 100) / 100
    const tier = flow >= FLOW_T3 ? 3 : flow >= FLOW_T2 ? 2 : flow >= FLOW_CHIP_AT ? 1 : 0
    return { flow, tier }
}

/** The call state machine — pure, the slice-185 shape verbatim: takes the
 *  tracker, answers `{ fire, tracker }` with a NEW tracker, and never
 *  mutates its inputs (frozen in, frozen out; the same state answers the
 *  same way forever).
 *  - tier ≤ 0 (chip hidden, board down) RESETS the tracker: a paused,
 *    replayed or downed chip never carries a stale rise.
 *  - A RISE is a strictly higher tier than the tracker's — the same tier is
 *    not a rise, and a fall is silence (the drop is felt, never narrated).
 *  - Fire only when the rise is real AND `tick - lastCallTick >=
 *    FLOW_CALL_CD` (the first rise of a run has no last call, so it fires
 *    at once — the chip's arrival IS the announcement).
 *  - The tracker follows the tier even on SUPPRESSED rises, so a wobble
 *    never machine-guns — and the next real rise past the refractory still
 *    fires, from the tier the wobble settled on. */
export function flowCallStep(tracker, tier, tick) {
    const prev = tracker || { tier: 0, lastCallTick: null }
    if (!tier || tier <= 0) return { fire: null, tracker: { tier: 0, lastCallTick: null } }
    const rise = tier > prev.tier
    const ready = prev.lastCallTick === null || tick - prev.lastCallTick >= FLOW_CALL_CD
    if (rise && ready) {
        return { fire: { tick, tier }, tracker: { tier, lastCallTick: tick } }
    }
    return { fire: null, tracker: { tier, lastCallTick: prev.lastCallTick } }
}

// ── THE FLOW PAYS (#3941 slice 187): the gauge becomes a gift ───────────────
// Slice 186 left flow a READ — a gauge that measures the ride, never pays it
// (the railflow doctrine, verbatim: "gauges measure, they don't pay"). The
// score-axis gift is a project (a speed-paying economy re-grounds the witness
// refs and score pins). This slice pays flow through the PROGRESSION axis: the
// run's PEAK flow tier banks a gem gift into the shop wallet at run end, so
// momentum literally pays (#3406) and the gift feeds the deck/helm/pad/skate
// loop. The gift rides the WALLET (shop.js bankGems), never the score — the
// sim is untouched, RUN_V stays 12, and no pin moves by construction.
//
// The gift is the peak, not the average: a run that TOUCHED the summit is paid
// for the summit, the same honesty the chip already wears (it spoke the tier,
// now the tier pays). COLD pays silence — the gift is for the flow, and a cold
// run earned nothing.

/** The gift the flow pays — gems banked at run end for the run's PEAK tier,
 *  index IS the tier like the read: COLD 0 (a cold run earned nothing), WARM
 *  1, HOT 2, REDLINE 4 — a deck's worth (NEON LINE costs 6, CRANIUM 4) for the
 *  summit ride. Calibrated against the world's own gems (14 laid, +1 wallet
 *  each): the gift is a real second source, never an inflation. */
export const FLOW_GIFT = [0, 1, 2, 4]

/** The flow gift: the gems the run's flow tier pays at run end. Pure and
 *  honest by construction — junk or out-of-range answers 0 (the gift law never
 *  guesses, the same silence the read answers a downed board), and the same
 *  tier answers the same gift forever. It reads the tier the chip already
 *  spoke and never touches the sim. (Slice 187 read the PEAK; slice 188 reads
 *  the tier the run KEPT — the table itself never moved.) */
export function flowGift(peakTier) {
    if (!Number.isInteger(peakTier) || peakTier < 0 || peakTier >= FLOW_GIFT.length) return 0
    return FLOW_GIFT[peakTier]
}

// ── THE FLOW KEEPS (#3941 slice 188): the gift pays the ride you lived in ───
// Slice 187 paid the PEAK — a run that TOUCHED the summit for one tick and
// coasted home paid the summit price (the README's own honest gap). This slice
// makes the payment follow the ride: a tier is KEPT when the run holds it a
// full second, and the gift pays the highest tier kept. The table (FLOW_GIFT)
// never moved — only the byte it indexes: the tier the run LIVED IN, off the
// same flowRead the chip speaks, credited where the ride lands.

/** A tier is KEPT when held this long — 60 ticks, one second at the sim's own
 *  60 Hz clock (the chip's breath period is ~1.05 s, the ride's own second).
 *  A tier held less is a touch or a wobble: the chip may have spoken it, but
 *  the ride never landed there, and the gift never pays for a landing the
 *  player did not make. */
export const FLOW_KEEP_AT = 60

/** The hold tracker's step — pure, the slice-185/186 shape verbatim: takes the
 *  tracker, answers a NEW tracker, never mutates its inputs (frozen in, frozen
 *  out; the same state answers the same way forever).
 *  - The first read STARTS the clock and credits nothing (a read is a moment,
 *    not an interval — the ride is credited from the first interval on).
 *  - Each later read credits the elapsed ticks (tick - tracker.tick, floored
 *    at 0) to the tier the read NOW speaks: the ride is credited where it
 *    lands. Under the render pass's per-frame reads the granularity is one
 *    frame — the same one-frame honesty the chip itself wears — and a boundary
 *    wobble splits credit symmetrically, never favouring the touch.
 *  - Junk tier or tick answers the tracker unchanged: the law never guesses
 *    a credit it was not given. */
export function flowKeepStep(holds, tier, tick) {
    const h = holds && Array.isArray(holds.ticks) ? holds : { ticks: [0, 0, 0, 0], tier: null, tick: null }
    if (!Number.isInteger(tier) || tier < 0 || tier >= FLOW_GIFT.length) return h
    if (!Number.isFinite(tick)) return h
    if (h.tier === null || h.tick === null) return { ticks: h.ticks.slice(), tier, tick }
    const ticks = h.ticks.slice()
    ticks[tier] += Math.max(0, tick - h.tick)
    return { ticks, tier, tick }
}

/** The tier the run KEPT: the HIGHEST tier held ≥ FLOW_KEEP_AT ticks — a
 *  summit you held a second pays the summit, a summit you touched pays
 *  whatever you kept. Junk answers 0 (nothing kept, nothing paid — the same
 *  silence the gift answers a cold run), and a never-read tier can never
 *  qualify: the law reads the ticks the ride actually earned. */
export function flowKeptTier(holds) {
    if (!holds || !Array.isArray(holds.ticks)) return 0
    let kept = 0
    for (let t = 1; t < FLOW_GIFT.length; t++) {
        const n = holds.ticks[t]
        if (Number.isFinite(n) && n >= FLOW_KEEP_AT) kept = t
    }
    return kept
}

// ── THE KEEP BONUS (#3941 slice 189): the kept ride compounds ───────────────
// Slice 188 made the gift pay the tier the run KEPT — but kept is binary per
// tier: a REDLINE held one second and a REDLINE held five pay the same 4 (the
// README's own honest gap: "whether holding REDLINE for five seconds should
// pay more than one is slice 189's feel question"). This slice answers yes —
// the kept tier's OWN duration compounds: every extra FULL second beyond the
// first adds the tier's bonus, to a cap. The verdict never moves (slice 188's
// law stands — the highest tier kept IS the verdict); the bonus is the
// duration's voice on top of it, and it reads the SAME held ticks the keep
// law already tracks (one witness, never a second read, never the sim).

/** The keep bonus — gems per EXTRA full second the kept tier was held, index
 *  IS the tier like the read: COLD 0 (the silence tier can never be kept, so
 *  its bonus is silence by construction), WARM 1, HOT 1, REDLINE 2 — the
 *  summit compounds fastest, the cruise modestly: duration is a mastery axis
 *  and the flagship's top ride pays most for it. The table is the law's own
 *  calibration — the gift stays "a real second source, never an inflation"
 *  (slice 187's standing line). */
export const FLOW_KEEP_BONUS = [0, 1, 1, 2]

/** The bonus cap: the law counts at most FLOW_KEEP_CAP extra seconds — the
 *  cap binds at exactly FIVE seconds held (FLOW_KEEP_AT × (CAP + 1) = 300
 *  ticks), so the law's full pay is five seconds of kept riding and a
 *  marathon mints no further. The wallet's own 999 cap is the economy's
 *  boundary; this is the law's, so the gift's growth is bounded by the law,
 *  not by the wallet. */
export const FLOW_KEEP_CAP = 4

/** The keep bonus: the gems the kept tier's DURATION pays on top of the
 *  table's byte. Pure and honest by construction — junk answers 0 (the bonus
 *  law never guesses), a tier not kept (held < FLOW_KEEP_AT ticks) pays
 *  silence, and the counted seconds are floored at WHOLE seconds: a
 *  half-second of extra riding is not yet a second earned. COLD can never
 *  qualify (flowKeptTier's loop starts at t=1, and FLOW_KEEP_BONUS[0] is 0),
 *  so a cold run's long silence pays nothing, ever. The law reads the ticks
 *  the ride actually earned and never writes one. */
export function flowKeepBonus(holds, keptTier) {
    if (!holds || !Array.isArray(holds.ticks)) return 0
    if (!Number.isInteger(keptTier) || keptTier < 1 || keptTier >= FLOW_GIFT.length) return 0
    const n = holds.ticks[keptTier]
    if (!Number.isFinite(n) || n < FLOW_KEEP_AT) return 0
    const extra = Math.min(FLOW_KEEP_CAP, Math.floor(n / FLOW_KEEP_AT) - 1)
    return FLOW_KEEP_BONUS[keptTier] * extra
}

/** The gift the kept tier pays IN FULL — the table's byte plus the duration's
 *  bonus: the one number checkEnd banks and the contract's `gift` previews
 *  (the card and the contract never disagree about what the run paid). Pure
 *  composition of the two laws above — same holds in, same payment out,
 *  forever. */
export function flowGiftKept(holds) {
    const t = flowKeptTier(holds)
    return flowGift(t) + flowKeepBonus(holds, t)
}
