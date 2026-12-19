// #8002 item 4 stage 2 — the unlock ladder: the earned-rider law. The
// original's character select did not hand out its roster — riders were
// EARNED with World Circuit results (SSX (2000), EA Canada). This ladder is
// the same law on our six seats: one rider per class rides from the first
// boot (JEFF / RIFF / TYRONE), the other three are won by the game's own
// books — a tournament win opens MAC, a cleared house opens SIG, a podium
// in the circuit opens KAELI. The laws are pure functions of the run's
// result book (mode, end, place) exactly as the sim ends it: race →
// 'win'/'lose' with the tournament place (g.place), showoff → 'win'/'time',
// warmup → 'warm', freeride → 'done'. Warmup and freeride bank nothing, so
// they open no gate. Unlocks persist per device (localStorage, guarded); a
// missing or corrupted book falls back to the starters — the ladder never
// takes a rider back and never bricks the select.

import { ROSTER } from './sim.js'

export const UNLOCK_KEY = 'ssx.riders.v1'

// The laws, in roster order. `test` reads the run's book; `earn` text lives
// on the ROSTER entry itself (one source for the card and the hint).
export const LAWS = [
    { rider: 1, test: (mode, end) => mode === 'race' && end === 'win' },
    { rider: 3, test: (mode, end) => mode === 'showoff' && end === 'win' },
    { rider: 5, test: (mode, end, place) => mode === 'race' && place >= 1 && place <= 3 },
]

// The riders who ride from the first boot: every seat without an earn law.
export const STARTERS = ROSTER.map((r, i) => (r.earn ? -1 : i)).filter((i) => i >= 0)

// The gates this result opens — pure; the caller filters the owned set so
// a repeat win earns nothing twice.
export function qualifies({ mode, end, place = 0 } = {}) {
    const out = []
    for (const law of LAWS) if (law.test(mode, end, place)) out.push(law.rider)
    return out
}

export function loadUnlocks() {
    try {
        if (typeof localStorage !== 'undefined') {
            const raw = localStorage.getItem(UNLOCK_KEY)
            if (raw) {
                const ids = JSON.parse(raw)
                if (Array.isArray(ids)) {
                    const owned = [...new Set(ids.filter((i) => Number.isInteger(i) && i >= 0 && i < ROSTER.length))]
                    for (const s of STARTERS) if (!owned.includes(s)) owned.push(s)
                    return owned.sort((a, b) => a - b)
                }
            }
        }
    } catch { /* private mode, a stale book — the starters ride */ }
    return [...STARTERS]
}

export function saveUnlocks(ids) {
    try {
        if (typeof localStorage !== 'undefined') {
            localStorage.setItem(UNLOCK_KEY, JSON.stringify([...ids].sort((a, b) => a - b)))
        }
    } catch { /* the session keeps them; the disk does not */ }
}

// #7294 scout: the freeride memory book. The practice ride's whole purpose is
// to beat yourself, and until now every run died at the line — the sheet
// named the tricks and the time, and nothing kept them. The book is one entry
// (the best ride's score, with its tricks and time as the certificate), in the
// same guarded-localStorage shape as the unlock ladder: a missing or corrupted
// book is simply no best yet — the ladder of memory never bricks and never
// invents a record.
export const FREERIDE_BEST_KEY = 'ssx.freeride.v1'

// The law, pure: a ride takes the book only by banked MORE points (a tie keeps
// the incumbent — the first ride to the number holds it); a zero-point ride
// never writes. `best` is null on a fresh device.
export function beatBest(best, ride) {
    if (!ride || !(ride.score > 0)) return best ?? null
    if (!best || ride.score > best.score) {
        return { score: ride.score, tricks: ride.tricks | 0, t: ride.t | 0 }
    }
    return best
}

export function loadFreerideBest() {
    try {
        if (typeof localStorage !== 'undefined') {
            const raw = localStorage.getItem(FREERIDE_BEST_KEY)
            if (raw) {
                const b = JSON.parse(raw)
                if (b && Number.isInteger(b.score) && b.score > 0 &&
                    Number.isInteger(b.tricks) && b.tricks >= 0 &&
                    Number.isInteger(b.t) && b.t >= 0) {
                    return { score: b.score, tricks: b.tricks, t: b.t }
                }
            }
        }
    } catch { /* private mode, a stale book — no best yet */ }
    return null
}

export function saveFreerideBest(best) {
    try {
        if (typeof localStorage !== 'undefined') {
            localStorage.setItem(FREERIDE_BEST_KEY, JSON.stringify(best))
        }
    } catch { /* the session keeps it; the disk does not */ }
}