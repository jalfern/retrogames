// IRON RING roster (#1095) — six original fighters as pure data on top of the
// shared fighting core. Each fighter: silhouette (build + hair), palette, stats
// multipliers, reach, and a specials table keyed to the engine's motion names
// (qcf / qcfx / qcf_S, dp / dpx / dp_S, rdp…, charge) — ex costs 50 meter,
// super needs a full bar and auto-upgrades the same motion.

import { fighterMoves } from '../../engine/fighting.js'

function sp(base, ex, sup) {
    const out = { [base.key]: base.move }
    if (ex) out[`${base.key}x`] = { ...base.move, ...ex }
    if (sup) out[`${base.key}_S`] = { ...base.move, ...sup, super: true }
    return out
}

const defs = [
    {
        id: 'kade', name: 'KADE', tag: 'THE HEART OF THE RING', cpu: 'insane',
        quote: 'HEART BEATS HYPE. NEXT.',
        ending: ['THEY SAID THE LADDER WAS TOO LONG.', 'EVERY RING EVER SAID THAT.', 'THE HEART NEVER COUNTS THE RUNGS.'],
        win: { _default: 'THE HEART NEVER SKIPS.', vexa: 'SPEED MET A WALL.', brakk: 'THE WALL LOST THE HUG.', hyde: 'NO AIR? NONE LEFT.' },
        lose: { _default: 'ONE MORE BEAT AND IT IS MINE.', brakk: 'THE WALL GOT ONE. NOT TWO.' },
        cpuStyle: { zone: 0.4 },
        build: { h: 1.0, bulk: 1.0, hair: 'headband' },
        color: { skin: 0xd9a066, top: 0x2f8f4e, pants: 0xe8e2cf, hair: 0x2b2118, accent: 0xd83a2f },
        specials: { qcf: { ex: true, super: true }, dp: { ex: true, super: true } },
        moves: {
            ...sp({ key: 'qcf', move: { type: 'special', startup: 11, active: 1, recovery: 22, dmg: 7, hitstun: 16, blockstun: 10, push: 0.12, projectile: { name: 'ember', speed: 0.16, dmg: 7, hitstun: 16, blockstun: 10 } } },
                { dmg: 9, projectile: { name: 'ember', speed: 0.22, dmg: 9, hitstun: 18, blockstun: 10 } },
                { startup: 8, dmg: 16, projectile: { name: 'ember', speed: 0.26, dmg: 16, hitstun: 24, blockstun: 14, ttl: 220, super: true } }),
            ...sp({ key: 'dp', move: { type: 'special', startup: 3, active: 8, recovery: 20, dmg: 10, hitstun: 20, blockstun: 12, push: 0.1, launch: 0.11, box: [0.25, 0.7, 1.45, 2.25] } },
                { dmg: 13, launch: 0.12 },
                { startup: 2, dmg: 7, hits: 3, rehit: 5, active: 11, launch: 0.135, super: true }),
        },
    },
    {
        id: 'vexa', name: 'VEXA', tag: 'TWICE THE STING', cpu: 'easy',
        quote: 'BLINKED AND MISSED ME.',
        ending: ['SIX CHALLENGERS. SIX BLINKS.', 'THEY ALL BLINKED AT THE SAME SPOT.', 'THE STING DOUBLES WHERE YOU EXPECT IT.'],
        win: { _default: 'TOO SLOW TO EVEN SEE IT.', tessa: 'GRAVITY CAUGHT ME FIRST, APPARENTLY.', kade: 'I BEAT THE HEART. TWICE.' },
        lose: { _default: 'YOU GOT LUCKY. ONCE.', hyde: 'NO AIR BETWEEN US? NONE FOR YOU, EITHER.' },
        cpuStyle: { zone: 0.2, jump: 0.3 },
        build: { h: 0.92, bulk: 0.85, hair: 'ponytail' },
        color: { skin: 0xe0b088, top: 0x2bb8d6, pants: 0x1b2f4a, hair: 0xd8c86a, accent: 0xffffff },
        walkMul: 1.18, jumpMul: 1.08, reach: 0.92,
        specials: { qcf: { ex: true, super: true }, dp: { ex: true, super: true } },
        moves: {
            ...sp({ key: 'qcf', move: { type: 'special', startup: 10, active: 1, recovery: 20, dmg: 6, hitstun: 14, blockstun: 9, push: 0.1, projectile: { name: 'sting', speed: 0.24, dmg: 6, hitstun: 14, blockstun: 9 } } },
                { dmg: 8, projectile: { name: 'sting', speed: 0.3, dmg: 8, hitstun: 16 } },
                { startup: 7, dmg: 14, projectile: { name: 'sting', speed: 0.34, dmg: 14, hitstun: 22, super: true } }),
            ...sp({ key: 'dp', move: { type: 'special', startup: 3, active: 7, recovery: 18, dmg: 8, hitstun: 18, push: 0.1, launch: 0.1, box: [0.2, 0.65, 1.35, 2.15] } },
                { dmg: 11 },
                { dmg: 8, hits: 2, rehit: 5, active: 7, launch: 0.12 }),
        },
    },
    {
        id: 'brakk', name: 'BRAKK', tag: 'THE WALL THAT HUGS BACK', cpu: 'hard',
        quote: 'YOU JUST HUGGED THE WALL.',
        ending: ['THEY CAME TO MOVE THE WALL.', 'THE WALL DOES NOT MOVE.', 'THEY LEFT HUGGING IT. EVERY ONE.'],
        win: { _default: 'THE WALL HUGS BACK.', vexa: 'SPEED NEVER REACHED THE WALL.', sable: 'THE WARD CANNOT WALL A HUG.' },
        lose: { _default: 'THE WALL CRACKED. NOT FALLING.', tessa: 'SHE DANCED AROUND IT. AGAIN.' },
        cpuStyle: { zone: 0.05, jump: 0.05 },
        build: { h: 1.12, bulk: 1.35, hair: 'bald' },
        color: { skin: 0xb87a4a, top: 0x7a4b21, pants: 0x3c342b, hair: 0x141414, accent: 0xc9a227 },
        walkMul: 0.82, hp: 115, reach: 1.08,
        specials: { qcf: { kick: true, ex: true, super: true }, charge: { ex: true, super: true } },
        moves: {
            ...sp({ key: 'qcf', move: { type: 'throw', startup: 4, active: 3, recovery: 24, dmg: 16, hitstun: 34, push: 0.16, launch: 0.1, box: [0.4, 0.55, 1.75, 1.9] } },
                { dmg: 20 },
                { dmg: 28, launch: 0.12 }),
            ...sp({ key: 'charge', move: { type: 'special', startup: 6, active: 4, recovery: 22, dmg: 13, hitstun: 20, blockstun: 12, push: 0.2, launch: 0.07, box: [0.4, 0.7, 1.9, 1.7] } },
                { dmg: 16 }, { dmg: 11, hits: 2, rehit: 5, active: 6 }),
        },
    },
    {
        id: 'sable', name: 'SABLE', tag: 'KEEPS HER DISTANCE', cpu: 'brutal',
        quote: 'DISTANCE IS A COURTESY I OWED YOU NOT.',
        ending: ['THEY SPENT THE FIGHT AT RANGE.', 'SHE SPENT IT CLOSING.', 'THE LAST METER IS ALWAYS HER METER.'],
        win: { _default: 'DISTANCE, PUNISHED.', kade: 'THE HEAT DIED AT MY DOOR.', brakk: 'THE WALL CAME TO THE WARD. BAD MOVE.' },
        lose: { _default: 'YOU CROSSED THE LINE. I EXCUSE THE LUCK.', tessa: 'SHE CLOSED THE SPACE BEFORE I WANTED.' },
        cpuStyle: { zone: 0.6 },
        build: { h: 1.02, bulk: 0.9, hair: 'bun' },
        color: { skin: 0x8d5a3b, top: 0x5a3d8f, pants: 0x2a2440, hair: 0x0e0e12, accent: 0x9f7aff },
        specials: { qcf: { ex: true, super: true }, qcb: { ex: true, super: true }, charge: { ex: true, super: true } },
        moves: {
            ...sp({ key: 'qcf', move: { type: 'special', startup: 13, active: 1, recovery: 24, dmg: 8, hitstun: 16, blockstun: 11, push: 0.14, projectile: { name: 'hex', speed: 0.13, dmg: 8, hitstun: 16, blockstun: 11, ttl: 200 } } },
                { dmg: 10, projectile: { name: 'hex', speed: 0.17, dmg: 10, ttl: 240 } },
                { dmg: 15, projectile: { name: 'hex', speed: 0.2, dmg: 15, hitstun: 22, ttl: 280, super: true } }),
            // the ward (#1732): a slow, lingering sigil that hangs in the air and
            // punishes hard — the opposite trade to her fast hex, so she can wall off
            // both lanes at once. Single-hit by law (no hits/rehit on a projectile).
            ...sp({ key: 'qcb', move: { type: 'special', startup: 15, active: 1, recovery: 26, dmg: 10, hitstun: 20, blockstun: 14, push: 0.18, projectile: { name: 'ward', speed: 0.1, dmg: 10, hitstun: 20, blockstun: 14, ttl: 320, y: 0.3 } } },
                { dmg: 13, projectile: { name: 'ward', speed: 0.14, dmg: 13, hitstun: 22, blockstun: 15, ttl: 300, y: 0.3 } },
                { startup: 10, dmg: 17, projectile: { name: 'ward', speed: 0.17, dmg: 17, hitstun: 26, blockstun: 18, ttl: 380, y: 0.3, super: true } }),
            ...sp({ key: 'charge', move: { type: 'special', startup: 7, active: 5, recovery: 24, dmg: 12, hitstun: 20, blockstun: 12, push: 0.18, launch: 0.09, box: [0.35, 0.6, 2.0, 1.6] } },
                { dmg: 15 }, { dmg: 10, hits: 2, rehit: 5, active: 6 }),
        },
    },
    {
        id: 'hyde', name: 'HYDE', tag: 'NO AIR BETWEEN US', cpu: 'normal',
        quote: 'TOLD YOU. NO AIR.',
        ending: ['SIX RINGS. SIX SILENCES.', 'NOBODY HEARD THEM COME IN.', 'THE QUIET IS THE PART THEY REMEMBER.'],
        win: { _default: 'TOLD YOU. NO AIR.', vexa: 'SPEED WALKED INTO BONE.', sable: 'THE WARD LEFT A GAP. I TOOK IT.' },
        lose: { _default: 'YOU LEFT AIR. YOU SHOULD NOT HAVE.', kade: 'THE HEART WINS THIS ONE. NEXT IS MINE.' },
        cpuStyle: { zone: 0.15, jump: 0.25 },
        build: { h: 1.04, bulk: 1.05, hair: 'mohawk' },
        color: { skin: 0xcfa07a, top: 0xb03030, pants: 0x22222a, hair: 0xa03434, accent: 0xf0d264 },
        walkMul: 1.1,
        specials: { qcf: { ex: true, super: true }, dp: { ex: true, super: true } },
        moves: {
            ...sp({ key: 'qcf', move: { type: 'special', startup: 6, active: 8, recovery: 18, dmg: 5, hits: 2, rehit: 4, travel: 0.05, hitstun: 16, blockstun: 10, push: 0.1, box: [0.45, 0.9, 1.85, 1.6] } },
                { dmg: 5, active: 9, hits: 3, rehit: 4, travel: 0.055 },
                { startup: 4, dmg: 5, active: 13, hits: 4, rehit: 4, travel: 0.06, launch: 0.09 }),
            ...sp({ key: 'dp', move: { type: 'special', startup: 3, active: 7, recovery: 19, dmg: 9, hitstun: 19, push: 0.1, launch: 0.1, box: [0.2, 0.7, 1.4, 2.2] } },
                { dmg: 12 }, { dmg: 6, hits: 3, rehit: 5, active: 11 }),
        },
    },
    {
        id: 'tessa', name: 'TESSA', tag: 'GRAVITY IS A SUGGESTION', cpu: 'brutal',
        quote: 'THE GROUND MISSED YOU MORE THAN I DID.',
        ending: ['THEY FOUGHT THE FLOOR ALL NIGHT.', 'THE FLOOR WAS NEVER ON HER SIDE.', 'GRAVITY SUGGESTS. SHE DECIDES.'],
        win: { _default: 'GRAVITY IS ONLY A SUGGESTION.', brakk: 'I DANCED AROUND THE WALL.', hyde: 'I WENT UP. YOU CANNOT FOLLOW UP.' },
        lose: { _default: 'THE GROUND CAUGHT ME. YOU TAKE THE ROUND.', sable: 'HER WARD KEPT THE FLOOR FOR HER.' },
        cpuStyle: { zone: 0.25, jump: 0.5 },
        build: { h: 0.96, bulk: 0.88, hair: 'braid' },
        color: { skin: 0xe8c09a, top: 0xe07a2a, pants: 0x2f4f3e, hair: 0x6a3a1a, accent: 0x7ee08a },
        walkMul: 1.05, jumpMul: 1.22, reach: 0.96,
        specials: { qcf: { ex: true, super: true }, dp: { ex: true, super: true } },
        moves: {
            ...sp({ key: 'qcf', move: { type: 'special', startup: 10, active: 1, recovery: 19, dmg: 6, hitstun: 14, blockstun: 9, push: 0.1, projectile: { name: 'seed', speed: 0.2, dmg: 6, hitstun: 14 } } },
                { dmg: 8, projectile: { name: 'seed', speed: 0.26, dmg: 8 } },
                { dmg: 13, projectile: { name: 'seed', speed: 0.3, dmg: 13, hitstun: 20, super: true } }),
            ...sp({ key: 'dp', move: { type: 'special', startup: 4, active: 9, recovery: 16, dmg: 9, hitstun: 18, push: 0.1, launch: 0.06, box: [0.2, 0.55, 1.5, 2.05] } },
                { dmg: 12 }, { dmg: 6, hits: 3, rehit: 5, active: 11 }),
        },
    },
]

export const ROSTER = defs.map((d) => ({ ...d, moves: fighterMoves(d) }))
export const BY_ID = Object.fromEntries(ROSTER.map((d) => [d.id, d]))

// arcade ladder: order + difficulty (the shared core reads def.cpu).
export const LADDER = ['vexa', 'tessa', 'hyde', 'sable', 'brakk', 'kade']

// #1761 item 3: per-matchup win/lose dialogue. Each fighter carries a `win`
// and a `lose` table keyed by the opponent's id (with a `_default` for every
// other matchup); the plain `quote` is the last fallback. Pure + data-only so
// ironringcheck proves it in Node and the cabinet wires it to the champion and
// continue screens.
export function matchupLine(id, opp, kind) {
    const def = BY_ID[id]
    if (!def) return ''
    const table = def[kind] || {}
    if (opp && table[opp]) return table[opp]
    return table._default || def.quote || ''
}

// #11731 gap 6: the per-fighter ending the champion screen plays as a
// sequence once the ladder is won — three beats per fighter, in order.
// Pure + data-only so ironringcheck proves every roster slot carries one.
export function endingLines(id) {
    const def = BY_ID[id]
    if (!def || !Array.isArray(def.ending)) return []
    return def.ending.filter((s) => typeof s === 'string' && s.length > 0)
}
