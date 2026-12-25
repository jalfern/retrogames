// #8002 item 4 stage 2 — the unlock ladder: the earned-rider law. The
// original's character select did not hand out its roster — riders were
// EARNED with World Circuit results (SSX (2000), EA Canada). This ladder is
// the same law on our eight seats (#9024): the three class starters ride
// from the first boot (JEFF / RIFF / TYRONE), the other five are won by the
// game's own books — a tournament win opens MAC, a cleared house opens SIG,
// a podium in the circuit opens KAELI, and the house's own medal tiers open
// its last two: a silver house (5x the target) opens NOVA, a gold house
// (10x) opens VEX. The laws are pure functions of the run's result book
// (mode, end, place, score) exactly as the sim ends it: race → 'win'/'lose'
// with the tournament place (g.place), showoff → 'win'/'time' with the banked
// score, warmup → 'warm', freeride → 'done'. Warmup and freeride bank
// nothing, so they open no gate. Unlocks persist per device (localStorage,
// guarded); a missing or corrupted book falls back to the starters — the
// ladder never takes a rider back and never bricks the select.

import { ROSTER, CFG, PLACE_PTS, BOARDS } from './sim.js'
import { venueById } from './course.js'

export const UNLOCK_KEY = 'ssx.riders.v1'

// The laws, in roster order. `test` reads the run's book; `earn` text lives
// on the ROSTER entry itself (one source for the card and the hint).
export const LAWS = [
    { rider: 1, test: (mode, end) => mode === 'race' && end === 'win' },
    { rider: 3, test: (mode, end) => mode === 'showoff' && end === 'win' },
    { rider: 5, test: (mode, end, place) => mode === 'race' && place >= 1 && place <= 3 },
    { rider: 6, test: (mode, end, place, score) => mode === 'showoff' && end === 'win' && score >= CFG.showoffTarget * 5 },
    { rider: 7, test: (mode, end, place, score) => mode === 'showoff' && end === 'win' && score >= CFG.showoffTarget * 10 },
]

// The riders who ride from the first boot: every seat without an earn law.
export const STARTERS = ROSTER.map((r, i) => (r.earn ? -1 : i)).filter((i) => i >= 0)

// The gates this result opens — pure; the caller filters the owned set so
// a repeat win earns nothing twice. `score` rides for the house's medal-tier
// gates (#9024); the place laws ignore it.
export function qualifies({ mode, end, place = 0, score = 0 } = {}) {
    const out = []
    for (const law of LAWS) if (law.test(mode, end, place, score)) out.push(law.rider)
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

// #9023 — the secret venue laws. Same shape as the rider ladder: a pure test
// over the run's book, a guarded book on disk, everything locked on a first
// boot. A venue opens by EARNING it with the mode it demands: PIPE DREAM is
// the showoff house's dream (one showoff win opens it), UNTRACKED is the
// freeride powder face (one finished freeride ride opens it). `venue` is the
// spine id ('pipe' / 'untracked' — course.js owns the ids); the select screen
// reads the name and teaser off venueById, never off this file.

export const VENUE_KEY = 'ssx.venues.v1'

export const VENUE_LAWS = [
    { venue: 'pipe', test: (mode, end) => mode === 'showoff' && end === 'win' },
    { venue: 'untracked', test: (mode, end) => mode === 'freeride' && end === 'done' },
]

// The gates this result opens — pure; the caller filters the owned set so a
// repeat ride earns nothing twice. Only laws whose venue exists ride.
export function qualifiesVenues({ mode, end } = {}) {
    const out = []
    for (const law of VENUE_LAWS) if (venueById(law.venue) && law.test(mode, end)) out.push(law.venue)
    return out
}

export function loadVenues() {
    try {
        if (typeof localStorage !== 'undefined') {
            const raw = localStorage.getItem(VENUE_KEY)
            if (raw) {
                const ids = JSON.parse(raw)
                if (Array.isArray(ids)) {
                    // keep only ids that are still venues — a stale book from a
                    // renamed spine never bricks the select
                    const known = VENUE_LAWS.map((l) => l.venue).filter((v) => venueById(v))
                    return [...new Set(ids.filter((v) => known.includes(v)))]
                }
            }
        }
    } catch { /* private mode, a stale book — both venues stay locked */ }
    return []
}

export function saveVenues(ids) {
    try {
        if (typeof localStorage !== 'undefined') {
            localStorage.setItem(VENUE_KEY, JSON.stringify([...new Set(ids)]))
        }
    } catch { /* the session keeps them; the disk does not */ }
}

// #11045 scout round 26: the board rack's memory. The original's rack hung on
// the rider and opened with rank; ours is one pick per device in the same
// guarded-localStorage shape as the rest of the books: a missing or corrupted
// entry is simply no pick yet — the rack's first board, never a brick.
export const BOARD_KEY = 'ssx.board.v1'

export function loadBoard() {
    try {
        if (typeof localStorage !== 'undefined') {
            const raw = localStorage.getItem(BOARD_KEY)
            if (raw) {
                const id = JSON.parse(raw)
                if (typeof id === 'string' && BOARDS.some((b) => b.id === id)) return id
            }
        }
    } catch { /* private mode, a stale book — the first board rides */ }
    return BOARDS[0].id
}

export function saveBoard(id) {
    try {
        if (typeof localStorage !== 'undefined') localStorage.setItem(BOARD_KEY, JSON.stringify(id))
    } catch { /* the session keeps it; the disk does not */ }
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

// #9002 scout (slot d, 2026-12-19) — the career's reward loop. The original's
// World Circuit was the mode players spent most of their time in (SSX (2000),
// EA Canada): a three-heat set paid a MEDAL (gold P1 / silver P2 / bronze P3),
// medals paid EXPERIENCE that grew the rider's stats, and the experience walked
// a rank ladder from NEWBIE to MASTER. Here every run ended at zero but the
// three earned riders — no medal language on any sheet, nothing that grew
// between runs. This is the same loop on our books, pure and guarded like the
// rest of progress.js:
//
// - MEDALS by the tournament's own place (g.place — the final standings rank,
//   the number the unlock ladder already reads): P1 GOLD, P2 SILVER, P3 BRONZE.
//   SHOWOFF medals scale off the house bank the way the original's Showoff
//   medals scaled off its course targets (Snowdream paid 10k/50k/100k bronze/
//   silver/gold on a ~10k course — so x1 / x5 / x10 of the house; our house is
//   CFG.showoffTarget, 8000). A cleared house therefore always pays at least
//   bronze; 40k silver; 80k gold. Warmup and freeride bank nothing, so they
//   win nothing — the same law the unlock ladder lives by.
// - XP from the game's own economy: race place points x10 (the 10/7/5/3/2/1
//   table rule 6 already pays), Showoff score/100. The original's XP table is
//   not public; the curve is ours and named here so the next pass can re-tune
//   it against a measured ladder.
// - RANKS are the original's ten names, walked at the XP marks below.
export const CAREER_KEY = 'ssx.career.v1'

export const RANKS = ['NEWBIE', 'ROOKIE', 'SENSEI', 'CONTENDER', 'NATURAL', 'STAR', 'VETERAN', 'CHAMP', 'SUPERSTAR', 'MASTER']
export const RANK_XP = [0, 100, 250, 450, 700, 1000, 1400, 1900, 2500, 3200]

export const emptyCareer = () => ({ medals: { GOLD: 0, SILVER: 0, BRONZE: 0 }, xp: 0, runs: 0 })

// The medal a run pays, pure. `place` is the tournament place (g.place);
// `score` is the rider's banked score at the line.
export function medalFor({ mode, end, place = 0, score = 0 } = {}) {
    if (mode === 'race' && (end === 'win' || end === 'lose')) {
        if (place === 1) return 'GOLD'
        if (place === 2) return 'SILVER'
        if (place === 3) return 'BRONZE'
        return null
    }
    if (mode === 'showoff' && end === 'win') {
        if (score >= CFG.showoffTarget * 10) return 'GOLD'
        if (score >= CFG.showoffTarget * 5) return 'SILVER'
        return 'BRONZE'
    }
    return null
}

// The experience a run pays, pure — zero for a ride that banks nothing.
export function xpFor({ mode, end, place = 0, score = 0 } = {}) {
    if (mode === 'race' && (end === 'win' || end === 'lose') && place >= 1) {
        return PLACE_PTS[Math.min(PLACE_PTS.length - 1, place - 1)] * 10
    }
    if (mode === 'showoff' && end === 'win') return Math.round(score / 100)
    return 0
}

// The rank an XP total walks, pure — monotone by construction (the marks rise).
export function rankFor(xp) {
    let r = 0
    for (let i = 0; i < RANK_XP.length; i++) if ((xp | 0) >= RANK_XP[i]) r = i
    return RANKS[r]
}

// The bank, pure: a new book from the old plus one run's pay. A repeat never
// takes a medal back; the totals only grow.
export function bankCareer(book, { medal = null, xp = 0 } = {}) {
    const src = book && book.medals ? book : emptyCareer()
    const next = { medals: { GOLD: 0, SILVER: 0, BRONZE: 0, ...src.medals }, xp: (src.xp | 0) + (xp | 0), runs: (src.runs | 0) + 1 }
    if (medal && next.medals[medal] != null) next.medals[medal] += 1
    return next
}

// #9283 item 2: the pay ceremony's voice, pure. A medal pays a tier-aware
// sting — gold rings the widest arpeggio, bronze the humblest two notes —
// and a run that walked a rank mark adds one ascending swell that lands
// after the sting has finished. A ride that banks nothing says nothing.
// Cue shape { kind, freq, to?, dur, type, vol, delay }: the component
// schedules these through the house controller (AudioController) and
// nothing more — the law stays pin-able without a browser.
export function payCues({ medal = null, rankUp = false } = {}) {
    const cues = []
    if (medal === 'GOLD') {
        // C5-E5-G5-C6: the full triad plus the octave, held on the top.
        cues.push({ kind: 'tone', freq: 523.25, dur: 0.09, type: 'square', vol: 0.09, delay: 0.05 })
        cues.push({ kind: 'tone', freq: 659.25, dur: 0.09, type: 'square', vol: 0.09, delay: 0.14 })
        cues.push({ kind: 'tone', freq: 783.99, dur: 0.09, type: 'square', vol: 0.09, delay: 0.23 })
        cues.push({ kind: 'tone', freq: 1046.5, dur: 0.28, type: 'square', vol: 0.1, delay: 0.32 })
    } else if (medal === 'SILVER') {
        // G4-B4-D5: a triad without the octave crown.
        cues.push({ kind: 'tone', freq: 392, dur: 0.09, type: 'square', vol: 0.08, delay: 0.05 })
        cues.push({ kind: 'tone', freq: 493.88, dur: 0.09, type: 'square', vol: 0.08, delay: 0.14 })
        cues.push({ kind: 'tone', freq: 587.33, dur: 0.2, type: 'square', vol: 0.08, delay: 0.23 })
    } else if (medal === 'BRONZE') {
        // E4-G4: two notes, and it knows it.
        cues.push({ kind: 'tone', freq: 329.63, dur: 0.09, type: 'triangle', vol: 0.07, delay: 0.05 })
        cues.push({ kind: 'tone', freq: 392, dur: 0.16, type: 'triangle', vol: 0.07, delay: 0.14 })
    }
    if (rankUp) {
        // The swell: one ascending glide C4→C6, delayed clear of the last
        // sting note's tail (a swell alone starts almost at once).
        const last = cues[cues.length - 1]
        const after = last ? last.delay + last.dur + 0.05 : 0.1
        cues.push({ kind: 'sweep', freq: 261.63, to: 1046.5, dur: 0.7, type: 'triangle', vol: 0.06, delay: after })
    }
    return cues
}

export function loadCareer() {
    try {
        if (typeof localStorage !== 'undefined') {
            const raw = localStorage.getItem(CAREER_KEY)
            if (raw) {
                const b = JSON.parse(raw)
                if (b && b.medals && Number.isFinite(b.xp) && b.xp >= 0 && Number.isFinite(b.runs) && b.runs >= 0) {
                    return { medals: { GOLD: b.medals.GOLD | 0, SILVER: b.medals.SILVER | 0, BRONZE: b.medals.BRONZE | 0 }, xp: b.xp | 0, runs: b.runs | 0 }
                }
            }
        }
    } catch { /* private mode, a stale book — the career starts at zero */ }
    return emptyCareer()
}

export function saveCareer(book) {
    try {
        if (typeof localStorage !== 'undefined') {
            localStorage.setItem(CAREER_KEY, JSON.stringify(book))
        }
    } catch { /* the session keeps it; the disk does not */ }
}