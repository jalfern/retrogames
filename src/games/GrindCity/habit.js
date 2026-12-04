// #3941 slice 98 — HABIT Fades Honestly: habit.js is the desk-side math for
// the bank slice 97 opened. Slice 97's honest gap 2, verbatim: "The count
// carries no time-decay: a word banked once a month ago reads as familiar as
// one banked yesterday. Recency weighting wants a clock the store doesn't keep
// (and a forgetting curve is a constant farm); parked." Here is the clock —
// handed IN as data: this module owns no store and keeps no wall clock (the
// cabinet owns both and calls these three functions with plain values).
// park.js still never hears any of it: what arrives at recapPathAt's third
// arg stays exactly what slice 97 defined — plain integer counts — only now
// those counts mean *effective* familiarity, not raw history.
//
// Half-life, honestly stated: HABIT_HALF_DAYS = 14 is not geometry, it is a
// product promise, and the laws pin what that number BUYS rather than trusting
// it — a weekly session keeps ≥70% of the beat (2^−½ ≈ 0.707), thirty days off
// erases five banks to a whisper, and the daily rider's folded asymptote (~21)
// sits PAST the engine's own saturation horizon (slice 97 measured: past the
// tenth bank nothing moves more than 0.0082), so decay can only ever take away
// familiarity that already stopped mattering. It never adds: age ≥ 0 makes the
// factor ≤ 1, and every clamp below only trims toward honest.
export const HABIT_HALF_DAYS = 14 // two weeks on the board halves the bank
export const HABIT_HALF_MS = HABIT_HALF_DAYS * 24 * 60 * 60 * 1000
export const HABIT_MAX = 999 // hygiene cap, same ceiling slice 97 carried

// The skew guard (never punish a wrong device clock): a stamp in the future —
// a corrected timezone, a DST jump, a 1970-reset — reads ZERO age, full
// credit. Age is clamped at the floor here and nowhere else, so a bank after
// a backwards jump pays what the player actually earned, and the stamp heals
// to the new now at write time (habitBank). A stamp must be a POSITIVE finite
// number to mean anything: Number(null) is 0 and epoch-zero is a wrong clock,
// not January 1970 — invalid stamps are treated as fresh (full credit), never
// as the oldest date on the machine.
const validStamp = (t) => { const x = Number(t); return Number.isFinite(x) && x > 0 }
const ageOf = (t, now) => Math.max(0, now - t)

// Effective familiarity of ONE entry: raw count faded by absence, rounded to
// the look count the engine reads (slice 97's n is an integer — the round is
// the honest granularity: half-remembered rounds UP to what you can still
// feel). No upper clamp is needed: age ≥ 0 ⇒ the factor ≤ 1 ⇒ eff ≤ n by
// algebra.
const fade = (n, t, now) => validStamp(t) ? Math.max(0, Math.round(n * Math.pow(2, -ageOf(t, now) / HABIT_HALF_MS))) : n

// Read the store (either generation) as a v2 map of [count, lastSeenMs].
// v1's bare counts MIGRATE WITH FULL CREDIT — stamped now — so the upgrade
// rides byte-identical to slice 97 until the next absence. Junk drops the
// word (never the store); a corrupt v2 stamp is treated as a migration
// (full credit, healed), never a punishment. The sanitizer matches slice
// 97's policy exactly: "seven"/−5/null/undefined add nothing, 2.7 truncates
// to 2, "3" reads as 3, true as 1, counts cap at HABIT_MAX.
export const loadHabit = (raw, now) => {
    const out = {}
    if (!raw || typeof raw !== 'object') return out
    for (const [w, v] of Object.entries(raw)) {
        if (typeof w !== 'string' || !w) continue
        if (Array.isArray(v)) { // v2: [count, lastSeenMs]
            const n = Math.trunc(Number(v[0]))
            if (Number.isFinite(n) && n > 0) out[w] = [Math.min(n, HABIT_MAX), validStamp(v[1]) ? Number(v[1]) : now]
        } else { // v1: a bare count — upgrade credit is full
            const n = Math.trunc(Number(v))
            if (Number.isFinite(n) && n > 0) out[w] = [Math.min(n, HABIT_MAX), now]
        }
    }
    return out
}

// The counts the NEXT flight reads: every word's faded bank, faded-to-zero
// words retired (recapPathAt sees a missing key — fresh — which is the truth).
export const habitEff = (store, now) => {
    const out = {}
    for (const [w, e] of Object.entries(store)) {
        if (!Array.isArray(e)) continue
        const v = fade(e[0], e[1], now)
        if (v > 0) out[w] = v
    }
    return out
}

// Spaced rehearsal, not a ratchet: banking folds the FADED history (slice 97
// stacked raw +1 per ride, so a year of monthly rides out-familiared a summer
// of dailies) and stamps the fresh look. Absence halves; a bank adds exactly
// one to what survived. Mutates the desk's own store; returns it for chaining.
export const habitBank = (store, words, now) => {
    for (const w of words) {
        if (typeof w !== 'string' || !w) continue
        const e = store[w]
        const kept = Array.isArray(e) ? fade(e[0], e[1], now) : 0
        store[w] = [Math.min(HABIT_MAX, kept + 1), now]
    }
    return store
}

// ── #3941 slice 99 — THE STARE CREDIT (dwells) ─────────────────────────────
// Slice 97 counted BANKS; slice 99 asks whether the bank was WATCHED. The
// recap flight holds each word's plate on screen while the crane lands and
// settles; the cabinet measures the hold per word in screen-milliseconds and
// keeps them in a second tagged map — grindcity.dwells.v1 = { word: [ms,
// stamp] } — shape-mirrored on the habit store so one policy serves both.
// DWELL_CAP_MS is hygiene, not physics: a minute of held screen is deep past
// any stare worth storing (five fully-held stops ≈ 9 s, so the cap sits a
// thousand-fold past the honest ceiling and can only be reached by junk).
// The same honesty rules as slice 98: this module names neither the store nor
// the wall clock — the cabinet hands both in as plain values. Stamps are
// shape-parity with the habit map (valid = positive finite; junk heals to the
// passed now); nothing here fades — a stare is an event that happened, and
// recency already rides the habit counts.
export const DWELL_CAP_MS = 60000 // hygiene ceiling on accumulated held time

// Read the dwells store: [ms, stamp] tuples. Junk drops the word, never the
// store; a bare finite number migrates to the tuple at its face value (no
// v1 existed — this is leniency, not a generation); negatives and words
// count nothing. ms lands at ≥ 0, capped, integer.
export const loadDwell = (raw, now) => {
    const out = {}
    if (!raw || typeof raw !== 'object') return out
    for (const [w, v] of Object.entries(raw)) {
        if (typeof w !== 'string' || !w) continue
        const t = Array.isArray(v) ? v[0] : v
        const n = Math.trunc(Number(t))
        if (Number.isFinite(n) && n > 0) out[w] = [Math.min(n, DWELL_CAP_MS), Array.isArray(v) && validStamp(v[1]) ? Number(v[1]) : now]
    }
    return out
}

// The plain { word: ms } map the cabinet hands the park at arming — park.js
// reads the held seconds and decides what counts as a look; the desk never
// says so. Words at 0 hold are omitted (absent reads as never seen).
export const dwellCredit = (store) => {
    const out = {}
    for (const [w, e] of Object.entries(store)) {
        if (!Array.isArray(e)) continue
        const n = Math.trunc(Number(e[0]))
        if (Number.isFinite(n) && n > 0) out[w] = Math.min(n, DWELL_CAP_MS)
    }
    return out
}

// Fold one flight's screen-seconds into the store: each seen word's held ms
// ADD to what the store already carries (stares accumulate — two glances that
// cross the park's two-second line is a word you've actually read), capped at
// DWELL_CAP_MS and stamped at the passed now. Junk seen-values (NaN, words,
// negatives, zero) add nothing and mint no entry. Mutates the desk's own
// store; returns it for chaining, same shape as habitBank.
export const dwellSee = (store, seen, now) => {
    if (!seen || typeof seen !== 'object') return store
    for (const [w, ms] of Object.entries(seen)) {
        if (typeof w !== 'string' || !w) continue
        const n = Number(ms)
        if (!Number.isFinite(n) || n <= 0) continue
        const prior = Array.isArray(store[w]) ? Math.max(0, Math.trunc(Number(store[w][0])) || 0) : 0
        store[w] = [Math.min(DWELL_CAP_MS, prior + n), now]
    }
    return store
}

// ── #3941 slice 100 — AMNESIA OUT LOUD (the fork, settled) ─────────────────
// Slice 99's handoff asked whether stares should fade like banks. Settled:
// NO — and the arithmetic is the argument. The habit curve was built for
// COUNTS (integers 1..999); re-aiming it at millisecond holds makes the two-
// second promise time-dependent: a barely-crossed 2000 ms hold drops back
// under the line within MINUTES (round(2000·r) < 2000 at any age at all,
// once the product leaves the rounding window), while a capped 60 s hold sits
// above it for ~69 days. The threshold would stop meaning "you read it" and
// start meaning "you read it recently AND deeply" — two promises wearing one
// number. A crossing is knowledge, not a habit: it is pinned permanent by
// law (the desk hands the park the stored seconds at any age; the curve
// above stays scoped to counts and appears exactly once in this module).
// What IS new here is the apology. Today a store that cannot be read resets
// silently; slice 98 made the forgetting honest and left the amnesia mute.
// storeLost answers the boot question honestly, from the raw text ALREADY in
// the cabinet's hand (no extra reads): an absent key is a fresh player —
// silence. Blank bytes were never written — silence. Bytes that PARSE are
// read by the sanitizers, and everything that could ever have meant credit
// survives their policy (healed stamps, migrated generations), so nothing was
// lost — silence, even if the survivors are zero (an entry that never meant
// anything was never a habit). Only bytes too broken to answer — garbage that
// once lived in the key — count as amnesia, and then the card says so once.
export const storeLost = (raw) => {
    if (typeof raw !== 'string' || raw.trim() === '') return false
    try { JSON.parse(raw); return false } catch { return true }
}
