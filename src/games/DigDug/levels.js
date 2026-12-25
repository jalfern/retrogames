// DIG DUG — stage data. 18 cols x 12 rows of 16px cells (288x192 field, 224 incl HUD).
// Row 0 is the HUD band, rows 1-2 open air, rows 3-10 dirt (four 2-row color
// layers), row 11 solid floor. Nothing here is random: spawn order rotates by
// seed, so scripts/dugcheck.mjs can audit and replay every seed.
//
//   rocks      : {col,row} boulders; support = dirt cells directly above them.
//                support -> 0 and the rock falls, crushing what it lands on.
//   vegSpots   : after two rocks drop in a round, veggies sprout at these cells.
//   comp       : the round's roster; the round clears when every enemy in it
//                has fallen (cap = how many may be on the field at once).
//   goal       : enemies defeated to clear the round (= comp.length).

export const CELL = 16
export const COLS = 18
export const ROWS = 12
export const W = COLS * CELL
export const H = 224
export const HUD_ROW = 0
export const AIR_TOP = 1
export const AIR_BOT = 2
export const DIRT_TOP = 3
export const DIRT_BOT = 10
export const FLOOR_ROW = 11
export const FIELD_Y0 = 16

export const LAYERS = ['#a8672c', '#8a4a22', '#6b3a1d', '#4d2a17']

// layer 0..3 from a grid row; air rows read as layer 0
export function layerOf(row) {
    if (row <= AIR_BOT) return 0
    return Math.min(3, Math.floor((row - DIRT_TOP) / 2))
}

export const ROUNDS = [
    {
        name: 'ROUND 1',
        goal: 8,
        comp: ['pooka', 'pooka', 'fygar', 'pooka', 'fygar', 'pooka', 'pooka', 'fygar'],
        cap: 3,
        ghostSpeed: 0.42,
        walkSpeed: 0.8,
        breathCd: 320,
        rocks: [{ col: 3, row: 5 }, { col: 7, row: 5 }, { col: 11, row: 5 }, { col: 15, row: 5 }],
        vegSpots: [{ col: 5, row: 8 }, { col: 9, row: 9 }, { col: 13, row: 8 }],
    },
    {
        name: 'ROUND 2',
        goal: 10,
        comp: ['pooka', 'fygar', 'pooka', 'pooka', 'fygar', 'pooka', 'fygar', 'pooka', 'fygar', 'pooka'],
        cap: 3,
        ghostSpeed: 0.58,
        walkSpeed: 1.05,
        breathCd: 220,
        rocks: [{ col: 2, row: 5 }, { col: 6, row: 7 }, { col: 10, row: 5 }, { col: 14, row: 7 }, { col: 16, row: 5 }],
        vegSpots: [{ col: 4, row: 9 }, { col: 8, row: 8 }, { col: 12, row: 9 }, { col: 15, row: 9 }],
    },
    {
        name: 'ROUND 3',
        goal: 12,
        comp: ['fygar', 'pooka', 'pooka', 'fygar', 'pooka', 'fygar', 'pooka', 'pooka', 'fygar', 'pooka', 'fygar', 'pooka'],
        cap: 4,
        ghostSpeed: 0.66,
        walkSpeed: 1.15,
        breathCd: 190,
        rocks: [{ col: 2, row: 7 }, { col: 5, row: 5 }, { col: 9, row: 7 }, { col: 12, row: 5 }, { col: 15, row: 7 }],
        vegSpots: [{ col: 3, row: 9 }, { col: 7, row: 9 }, { col: 11, row: 9 }, { col: 14, row: 9 }],
    },
]

// ---------------------------------------------------------------- endless ----
// #10871 — the 1982 cabinet never ended: past the three authored rounds the
// field is generated from the seed, holding the invariants dugcheck audits
// (rocks hang in rows 4-9, one per column — two rocks stacked in one column
// would drop the lower one the instant the upper pocket carves; veggie spots
// sit in the dirt, clear of rock pockets). Roster pressure escalates after
// round 12 — a 4th enemy on the field — and the pace steps up after round 36
// (ghosts and walkers 8% faster). All of it fnv-derived: same seed, same dig,
// forever, so dugcheck can audit and replay every generated round.

function fnv(str) {
    let h = 0x811c9dc5
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0 }
    return h
}

const GEN_BASE = ROUNDS[ROUNDS.length - 1] // the deep-dig pace is the floor to escalate from

export function makeRound(seed, round) {
    const h = (tag) => fnv(`${seed}:gen:${round}:${tag}`)
    // roster: the dig deepens — one more body every 8 rounds past round 3, up to 12
    const goal = Math.min(8 + Math.floor((round - 2) / 8), 12)
    const comp = []
    for (let i = 0; i < goal; i++) comp.push(h(`k${i}`) % 3 === 0 ? 'fygar' : 'pooka')
    // rocks: 4-5 boulders, rows 4-9, one per column
    const rocks = []
    const usedCol = new Set()
    for (let i = 0; i < 40 && rocks.length < 4 + (h('rn') % 2); i++) {
        const col = h(`rc${i}`) % COLS
        const row = DIRT_TOP + 1 + (h(`rr${i}`) % (DIRT_BOT - DIRT_TOP - 1))
        if (usedCol.has(col)) continue
        usedCol.add(col)
        rocks.push({ col, row })
    }
    // veggie spots: 3-5 cells in the dirt, never on a rock pocket
    const vegSpots = []
    const taken = new Set(rocks.map((k) => `${k.col},${k.row}`))
    for (let i = 0; i < 30 && vegSpots.length < 3 + (h('vn') % 3); i++) {
        const col = h(`vc${i}`) % COLS
        const row = DIRT_TOP + (h(`vr${i}`) % (DIRT_BOT - DIRT_TOP + 1))
        const key = `${col},${row}`
        if (taken.has(key)) continue
        taken.add(key)
        vegSpots.push({ col, row })
    }
    return {
        name: `ROUND ${round + 1}`,
        goal, comp,
        cap: 3, // the field holds three until round 13 (index 12) — roundAt escalates
        ghostSpeed: GEN_BASE.ghostSpeed,
        walkSpeed: GEN_BASE.walkSpeed,
        breathCd: GEN_BASE.breathCd,
        rocks, vegSpots,
    }
}

// the one read path for round data: authored rounds pass through byte-for-byte
// (rounds 1-3 keep their calibrated pace), generated rounds come from
// makeRound, and the late-round escalations apply on top of either.
export function roundAt(seed, round) {
    const base = round < ROUNDS.length ? ROUNDS[round] : makeRound(seed, round)
    const mul = round >= 36 ? 1.08 : 1
    return {
        ...base,
        cap: round >= 12 ? 4 : base.cap,
        ghostSpeed: base.ghostSpeed * mul,
        walkSpeed: base.walkSpeed * mul,
    }
}

export function roundName(round) {
    return round < ROUNDS.length ? ROUNDS[round].name : `ROUND ${round + 1}`
}

// pump kill value by kind and dirt layer (deep = the classic's big numbers);
// a kill up in the open air pays half of layer 0.
export const PUMP_POINTS = {
    pooka: [200, 400, 800, 1000],
    fygar: [300, 600, 1000, 1200],
}
export const ROCK_BASE = 300 // per enemy: ROCK_BASE * (layer+1) * how-many-this-rock-crushed
export const ROUND_BONUS = (round) => 1000 * (round + 1)

// The original's bonus ladder. Documented: Internet Archive's arcade_digdug
// page — "the most points attainable from a single bonus fruit (or vegetable)
// is 8000 from the pineapple, which appears in every round of the game from
// the seventeenth round onwards"; the rest of the table is the classic score
// table (MobyGames). The two-rock items pay by kind, and the window per round
// gates the high tiers. Only the 8000-at-17 gate is documented; the mid
// windows are a calibration choice (README honest-gaps notes it).
export const VEG_TABLE = [
    { kind: 'garlic', pts: 200 },
    { kind: 'turnip', pts: 300 },
    { kind: 'pork', pts: 500 },
    { kind: 'eggplant', pts: 600 },
    { kind: 'grasshopper', pts: 700 },
    { kind: 'rooster', pts: 800 },
    { kind: 'pig', pts: 1000 },
    { kind: 'apple', pts: 2000 },
    { kind: 'pineapple', pts: 8000 },
]
export const VEG_WINDOW = (round) => (round >= 17 ? [0, 8] : round >= 9 ? [2, 7] : [0, 4])
