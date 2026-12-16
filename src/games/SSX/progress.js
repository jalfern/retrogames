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