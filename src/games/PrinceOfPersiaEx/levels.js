// levels.js — the worlds of PRINCE OF PERSIA EX, as ASCII into one grid.
//
// Legend:
//   #  solid stone (floor, wall, ledge — its TOP is the climbable surface)
//   ^  spike (solid stone's deadlier cousin: SOLID, but touching it kills —
//      jump the run; the 1989 rebuild's '^' under the same rule)
//   .  open air
//   P  the prince's start (stands on the floor below it)
//   E  the exit door (reach it on foot; the door is drawn rising from it)
//   T  wall torch (sconce on the back wall — light, no collision)
//   B  hanging banner (cloth simulated from its top row — no collision)
//   G  guard post (stage 2b of #7243): a guard stands on the floor below it
//      (same convention as P and E) and patrols from there — steel only
//
// Depth (stage 2a of #7243): below the bottom row is the VOID, not bedrock —
// a hole punched in the floor row is a bottomless shaft (the 1989 rebuild
// keeps "two pit rows below the ground floor so a drop is really lethal";
// EX's grid is one floor thick, so the shaft IS the hole). Level 1's two-wide
// gap in its floor row was a staged drop under bedrock; it is now a real pit.
//
// The room-flip chains, the mirror image, the Shadow, Jaffar and the hour's
// full twelve-level run remain stage 2/3.

const RAW = [
    {
        name: 'THE NIGHT COURT',
        rows: [
            '..............................',
            '.....B..............B.........',
            '..............................',
            '..............................',
            '.....................T........',
            '..........T...................',
            '..............................',
            '................##............',
            '.P..............###......E....',
            '#############..###############',
        ],
    },
    {
        // stage 2a of #7243: the second court. Same grammar as the night court
        // (ledge to climb, gap to leap) plus the two new teeth: a spike run to
        // jump and a hole punched in the floor row — under the void rule that
        // hole is a bottomless shaft. EX names its own courts (the 1989
        // rebuild's names are its own); the moon terrace sits under the same
        // night sky the backdrop already paints.
        name: 'THE MOON TERRACE',
        rows: [
            '..............................',
            '....B...............B.........',
            '..............................',
            '..............T...............',
            '..............................',
            '.......................T......',
            '..............................',
            '..............................',
            '.P...##.......^^....##...E....',
            '##########..##################',
        ],
    },
    {
        // stage 2b of #7243: the third court — the guard post. One guard walks
        // between the prince and the door: the iconic wall you answer with
        // steel (strike on X/B, block on Up). A low ledge breaks the walk so
        // the duel is not a straight line, but the floor is whole — the fight,
        // not the footing, is the lesson here.
        name: 'THE GUARD POST',
        rows: [
            '................................',
            '.....B...............B..........',
            '..........................T.....',
            '................................',
            '................................',
            '..........T.....................',
            '................................',
            '................................',
            '.P........##............G.....E.',
            '################################',
        ],
    },
]

export const LEVEL_COUNT = RAW.length
export const LEVEL_NAMES = RAW.map((l) => l.name)

export function parse(def) {
    const rows = def.rows
    const H = rows.length
    const W = Math.max(...rows.map((r) => r.length))
    const solid = new Uint8Array(W * H)
    const torches = []
    const banners = []
    const guards = []
    let start = { c: 1, r: H - 2 }
    let exit = { c: W - 2, r: H - 2 }
    for (let r = 0; r < H; r++) {
        const line = rows[r]
        for (let c = 0; c < W; c++) {
            const ch = line[c] || '.'
            const i = r * W + c
            if (ch === '#') solid[i] = 1
            else if (ch === '^') solid[i] = 2 // solid, but lethal on touch
            else if (ch === 'P') start = { c, r }
            else if (ch === 'E') exit = { c, r }
            else if (ch === 'T') torches.push({ c, r })
            else if (ch === 'B') banners.push({ c, r })
            else if (ch === 'G') guards.push({ c, r })
        }
    }
    // the start must stand on something; the exit must too — fail loudly at
    // module load rather than at play time
    if (start.r + 1 >= H || solid[(start.r + 1) * W + start.c] !== 1) {
        throw new Error(`level ${def.name}: start has no floor under it`)
    }
    if (exit.r + 1 >= H || solid[(exit.r + 1) * W + exit.c] !== 1) {
        throw new Error(`level ${def.name}: exit has no floor under it`)
    }
    // a guard stands where the prince does — on the floor below (stage 2b)
    for (const gd of guards) {
        if (gd.r + 1 >= H || solid[(gd.r + 1) * W + gd.c] !== 1) {
            throw new Error(`level ${def.name}: guard has no floor under it`)
        }
    }
    return { name: def.name, W, H, solid, torches, banners, guards, start, exit }
}

export const LEVELS = RAW.map(parse)