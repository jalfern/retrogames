// The named cast's own words (#8067, item 4). The naming pass (#7753
// item 5) gave the cast their names — SIR ORRIC, THE SENTRIES, the
// keeper, the husk — and the act banners, gift lines and strip cry
// carried the yard's voice. What was missing was the cast speaking for
// itself. These tables are that voice: authored lines per kind, in the
// NES-interstitial cadence the look page sets (short, all caps).
//
// The law this module is built under: NEVER RNG. Every table is fixed,
// and the render layer advances it with a counter — deterministic
// cycling, the same discipline as the act banners. The sim never reads
// this module: the seed stream is untouched, so armorcheck's 210 pins
// cannot see it, and a replay of the same seed tells the same lines.
//
// The husk is the one kind whose voice is a witness of its silence —
// "no cry inside to answer" is its authored nature (slice 18), so its
// lines name the emptiness instead of filling it.

export const ORRIC_FALL = [
    'SIR ORRIC FALLS',
    'MY EMBER GOES OUT',
    'THE STONE TAKES ME',
    'SO CLOSE TO THE GATE',
]

export const ORRIC_CRY = [
    'FOR THE RAMPART',
    'BURN, LITTLE FLAME',
    'THE WATCH BURNS TOO',
    'HERE I STAND',
]

export const KEEPER_FALL = [
    'THE KEEPER KNEELS',
    'STONE REMEMBERS STONE',
    'I KEPT THE GATE',
    'THE LONG WATCH ENDS',
]

export const HUSK_FALL = [
    'THE EMPTY SUIT FALLS',
    'NOTHING WAS EVER INSIDE',
    'IRON ANSWERS IRON',
    'THE HUSK DREAMS OF NOTHING',
]

// The two peaks that had no words of their own (#8142): the gate sealing
// behind the knight, and the stage held. Both are SIR ORRIC's registers —
// he is the one who walks through the seal and the one who holds the stage.
export const ORRIC_SEAL = [
    'THE GATE SEALS BEHIND ME',
    'NO ROAD BACK NOW',
    'THE YARD IS ALL WORLD',
    'STONE SHUTS ON STONE',
]

export const ORRIC_HOLD = [
    'THE RAMPART HOLDS',
    'THE WATCH GOES ON',
    'ANOTHER STONE SAFE',
    'THE NIGHT IS MINE',
]

// The sentries' own register (#8306, item 3). THE SENTRIES were the one
// named character that died silent — their only voice was the act banners
// crying "THE SENTRIES TAKE THE LEDGES". Now each kind speaks for its own
// fall: the ground sentries (needle, bound) murmur in the torch-iron grey,
// and the sky kind answers in its red-eye red. Pushed as a low murmur
// under the main line, never assigned over it.
export const SENTRY_FALL = [
    'A SENTRY FALLS',
    'THE WATCH IS ONE SHORT',
    'THE TORCH TAKES ANOTHER',
    'IRON SLEEPS NOW',
]

export const SHRIKE_FALL = [
    'THE SHRIKE FALLS',
    'IRON FEATHERS SCATTER',
    'THE RED EYE CLOSES',
    'THE SKY KIND IS ONE LESS',
]

// The deterministic advance: a counter picks the line, never chance.
// Negative counts wrap the same way the act banners' math does.
export function cycle(table, n) {
    return table[((n % table.length) + table.length) % table.length]
}