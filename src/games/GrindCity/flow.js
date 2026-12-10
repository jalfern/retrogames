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

/** The flow gift: the gems the run's PEAK flow tier pays at run end. Pure and
 *  honest by construction — junk or out-of-range answers 0 (the gift law never
 *  guesses, the same silence the read answers a downed board), and the same
 *  tier answers the same gift forever. It reads the tier the chip already
 *  spoke and never touches the sim. */
export function flowGift(peakTier) {
    if (!Number.isInteger(peakTier) || peakTier < 0 || peakTier >= FLOW_GIFT.length) return 0
    return FLOW_GIFT[peakTier]
}
