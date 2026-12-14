// levels.js — the worlds of PRINCE OF PERSIA EX, as ASCII into one grid.
//
// Legend:
//   #  solid stone (floor, wall, ledge — its TOP is the climbable surface)
//   .  open air
//   P  the prince's start (stands on the floor below it)
//   E  the exit door (reach it on foot; the door is drawn rising from it)
//   T  wall torch (sconce on the back wall — light, no collision)
//   B  hanging banner (cloth simulated from its top row — no collision)
//
// Stage 1 of #7243 ships one level. The room-flip chains, the mirror image,
// the Shadow, Jaffar and the hour's full twelve-level run are stage 2.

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
]

export const LEVEL_COUNT = RAW.length
export const LEVEL_NAMES = RAW.map((l) => l.name)

function parse(def) {
    const rows = def.rows
    const H = rows.length
    const W = Math.max(...rows.map((r) => r.length))
    const solid = new Uint8Array(W * H)
    const torches = []
    const banners = []
    let start = { c: 1, r: H - 2 }
    let exit = { c: W - 2, r: H - 2 }
    for (let r = 0; r < H; r++) {
        const line = rows[r]
        for (let c = 0; c < W; c++) {
            const ch = line[c] || '.'
            const i = r * W + c
            if (ch === '#') solid[i] = 1
            else if (ch === 'P') start = { c, r }
            else if (ch === 'E') exit = { c, r }
            else if (ch === 'T') torches.push({ c, r })
            else if (ch === 'B') banners.push({ c, r })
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
    return { name: def.name, W, H, solid, torches, banners, start, exit }
}

export const LEVELS = RAW.map(parse)