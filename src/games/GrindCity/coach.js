// GRIND CITY — the first-run coach (#3941 slice 11, #3964 finding 4).
// The classics taught by standing at the park: pump, pop, grab — three beats,
// shown at the moment they apply and never repeated once demonstrated. Pure
// module: decides from the VISIBLE state only (stateOf shape + a cabinet-tracked
// air timer), total over junk, no DOM. The cabinet owns the timer, the store
// (grindcity.hints.v1) and the chip; the sim never hears about any of this.

export const HINT_TTL = 8            // seconds of mercy before a hint steps aside

// One hint per beat of the pump → transition → air loop, phone-brief text.
export const HINTS = [
    { id: 'pump', text: 'HOLD B ON A SLOPE — PUMP = SPEED' },
    { id: 'ollie', text: 'OLLIE AT THE LIP — FLY THE GAP' },
    { id: 'grab', text: 'HOLD A IN THE AIR — GRAB IT' },
]

const fin = (v) => Number.isFinite(v)
const rolling = (st) => !st.air && !st.grinding && !st.stall && !st.manual

/** Which hint (id) the rider needs this frame, or null. `st` is the visible
 *  state (stateOf + {airT}) and `flags` the demonstrated-beat record
 *  ({pump,ollie,grab,started} — missing means never). Ordered: pump first —
 *  speed is the precondition for the other two beats. */
export function pickHint(st, flags) {
    if (!st || typeof st !== 'object' || st.phase !== 'play') return null
    const f = flags && typeof flags === 'object' ? flags : {}
    if (f.started !== 1) return null          // the card covers the pre-first-run lobby
    const x = st.x, z = st.z, h = st.heading
    if (!f.pump && rolling(st) && fin(st.slope) && st.slope > 0.18) return 'pump'
    if (!f.ollie && rolling(st) && fin(st.speed) && st.speed >= 3
        && fin(x) && fin(z) && x > -6 && x < 13.5 && z > 0 && z < 6.5
        && fin(h) && Math.sin(h) > 0.45) return 'ollie'
    if (!f.grab && st.air && fin(st.airT) && st.airT > 0.12) return 'grab'
    return null
}

/** Immutably mark a beat as demonstrated; returns the new flags object. */
export function eatBeat(flags, id) {
    const f = flags && typeof flags === 'object' ? { ...flags } : {}
    if (HINTS.some((h) => h.id === id)) f[id] = 1
    return f
}

/** The attract-screen flow card shows for visitors who have never dropped in. */
export function wantsCard(flags) {
    return !(flags && typeof flags === 'object' && flags.started === 1)
}

// ── #3941 slice 13: ATTRACT TEACHES ──────────────────────────────────────
// The classic arcade demo grammar (THPS2 era): the attract loop doesn't just
// show off — it teaches. While a first-time visitor watches, the riding bot
// demonstrates the same three beats at the same honest gates live play uses,
// and the card keeps score of what you've seen. Pure, like the rest of this
// file: the cabinet owns the timers, the store and the chip; the sim never
// hears about any of it.

export const DEMO_MIN = 0.5          // seconds a demonstrated beat stays readable

// Card-tally word per beat — short enough for one phone line. Honest by
// construction: each label is a verbatim word of its hint text (grindcheck
// pins it), so the tally never names a move the chip never said.
export const DEMO_LABELS = { pump: 'PUMP', ollie: 'FLY', grab: 'GRAB' }

/** Pre-first-run twin of pickHint: same corridors, same priority — only the
 *  lobby lock differs (the demo speaks before the player's first line; the
 *  cabinet gates it to first-timers, so `started` is forced open here). */
export function pickDemo(st, seen) {
    return pickHint(st, { ...(seen && typeof seen === 'object' ? seen : {}), started: 1 })
}

/** All three beats demonstrated this visit? Total over junk. */
export function demoDone(seen) {
    const f = seen && typeof seen === 'object' ? seen : {}
    return HINTS.every((h) => f[h.id] === 1)
}

/** Decode the store: only 1s survive, everything else reads as "never". */
export function validFlags(raw) {
    if (!raw || typeof raw !== 'object' || raw.v !== 1) return {}
    const out = {}
    for (const k of ['pump', 'ollie', 'grab', 'started']) if (raw[k] === 1) out[k] = 1
    return out
}
