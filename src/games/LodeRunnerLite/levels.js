// LODE RUNNER-LITE — vault construction, 1983 rules. Levels are ASCII the way
// the original maps read; every row is built by `row(fn)` so a width bug is
// impossible, and `scripts/lodecheck.mjs` proves each vault winnable by the
// REAL no-jump, no-dig autopilot (guards hunting live) before a browser ships.
//
//   =  concrete (never diggable)      #  brick (diggable floor)
//   ~  rope (you hang ONE CELL under it)  |  ladder
//   *  gold                    .  air
//   P  spawn   G  guard        (their cells parse to air)
//
// The EXIT is the hidden ladder in column EXIT_X: a run of `|` from the exit
// cell (the top rung, `extra.exit`) down toward the floor. `sim.js` conceals
// it until every gold is in the runner's hands, and the vault clears when the
// runner climbs off its top. There is no clock and no fixed gate cell.
//
// Construction contracts (lodecheck fails the build on any violation):
//   1. Nothing supports a rope: the cell under every rope is air, a ladder or
//      a hanging gold — a guard must never be able to walk into a hanger.
//   2. Every rope line is reachable: a ladder's TOP cell sits in the hang row
//      directly under a rope, so you climb it and dangle onto the line.
//   3. Spawn, gold and guards all stand on something; the exit cell sits at
//      the top of its ladder run.
//   4. No cell is walled in on all four sides (nothing can be entombed).

import { W, H, EMPTY, BRICK, SOLID, ROPE, LADDER, GOLD } from './sim.js'

const CH = { '=': SOLID, '#': BRICK, '~': ROPE, '|': LADDER, '*': GOLD, '.': EMPTY }
const EXIT_X = 2

const row = (fn) => '=' + Array.from({ length: W - 2 }, (_, i) => fn(i + 1)).join('') + '='
const wall = () => row(() => '=')
const air = () => row(() => '.')
const floor = () => row(() => '#')
const marks = (m) => row((x) => m[x] || '.')
// a row that also carries the hidden exit ladder in column EXIT_X
const ex = (fn) => row((x) => (x === EXIT_X ? '|' : fn(x)))
const ladderCol = (cols, fn) => row((x) => (x === EXIT_X || cols.includes(x) ? '|' : fn(x)))

function parse(rows, name, extra) {
    const grid = new Uint8Array(W * H)
    const guards = []
    let spawn = null
    rows.forEach((r, y) => {
        if (r.length !== W) throw new Error(`${name}: row ${y} is ${r.length} wide, want ${W}:\n${r}`)
        for (let x = 0; x < W; x++) {
            const c = r[x]
            if (c === 'P') { spawn = { x, y }; grid[y * W + x] = EMPTY }
            else if (c === 'G') { guards.push({ x, y }); grid[y * W + x] = EMPTY }
            else if (CH[c] !== undefined) grid[y * W + x] = CH[c]
            else throw new Error(`${name}: '${c}' at (${x},${y}) is not a tile`)
        }
    })
    if (!spawn || !extra.exit) throw new Error(`${name}: needs P and an exit`)
    let need = 0
    for (let i = 0; i < grid.length; i++) if (grid[i] === GOLD) need++
    return {
        name,
        need,
        lives: extra.lives ?? 3,
        spawn,
        exit: { ...extra.exit },
        guards,
        proves: extra.proves,
        build: () => grid,
    }
}

// 19 rows: wall, air, 13 vault rows (2-14), floor level, brick, brick, brick.
// The three brick rows are the ground: the walk level sits on `marks`, its
// strata are the `floor()` rows you dig through, and the LAST row is diggable
// floor-rock too — a hole through all three strata is the deep shaft (#1942,
// deepened to three cells by #1952: deeper grave, and the dig pays).
// The edge columns stay concrete (row() wraps every row in '=').
// `top` must be exactly 13 rows and already carry the exit ladder in col 2.
const vault = (top, floorMarks) => [
    wall(),
    air(),
    ...top,
    marks(floorMarks),
    floor(),
    floor(),
    floor(),
]

// n plain rows, exit ladder only
const plain = (n) => Array.from({ length: n }, () => ex(() => '.'))

export const LEVELS = [
    // --------------------------------------------------------- level 1 ----
    // FIRST LADDER — run, climb, and the hidden exit. Two nuggets on the
    // floor, a guard pacing the far end, and the exit ladder by the spawn.
    // Collect the gold, come back to the ladder, climb off the top.
    parse(vault(plain(13), { 1: 'P', 8: '*', 14: '*', 26: 'G' }), 'FIRST LADDER',
        { exit: { x: EXIT_X, y: 2 }, lives: 3, proves: ['pursued'] }),

    // --------------------------------------------------------- level 2 ----
    // THE ROPE — three nuggets dangle from a line over the middle hall. The
    // col-8 ladder climbs to the hang row: dangle, swing, and take them, plus
    // one on the floor. TWO guards hunt the floor below the line, one from
    // each wing (#1991): the crossing the solver makes is triangulation, and
    // the diggable hall between them is where a closing brick can catch a
    // pair — the chain rung of the trap ladder pays in actual play now.
    parse(vault(
        [
            ex(() => '.'),                                                    // 2
            ex(() => '.'),                                                    // 3
            ex(() => '.'),                                                    // 4
            ex((x) => (x >= 6 && x <= 18 ? '~' : '.')),                       // 5: the line
            ex((x) => (x === 8 ? '|' : (x === 10 || x === 13 || x === 16 ? '*' : '.'))),  // 6: ladder top + gold
            ...Array.from({ length: 8 }, () => ladderCol([8], () => '.')),    // 7-14: col-8 ladder
        ],
        { 1: 'P', 4: '*', 29: 'G', 24: 'G' },
    ), 'THE ROPE',
        { exit: { x: EXIT_X, y: 2 }, lives: 3, proves: ['swing', 'pursued'] }),

    // --------------------------------------------------------- level 3 ----
    // THE VAULT — a long line over the middle, gold on each tier, and a guard
    // that must be crossed on the way to the exit ladder. The crossing is the
    // ROPE, not the floor: the last nugget hangs at the line's far end (x20),
    // so the runner collects all five aloft — the one highway the walker can
    // never enter — and rides it home. Landing west of the guard with its own
    // slack, the runner takes the hidden ladder and the vault clears without
    // spending a life (#2550: perfect play must pay, and the attract demo IS
    // the proof). Take every gold, then the exit ladder is the only way off
    // the top of the screen.
    parse(vault(
        [
            ex(() => '.'),                                                    // 2
            ex(() => '.'),                                                    // 3
            ex((x) => (x >= 5 && x <= 20 ? '~' : '.')),                       // 4: the line
            ex((x) => (x === 5 ? '|' : (x === 8 || x === 12 || x === 16 || x === 20 ? '*' : '.'))),  // 5: ladder top + gold (last nugget at the line's end)
            ...Array.from({ length: 9 }, () => ladderCol([5], () => '.')),    // 6-14: col-5 ladder
        ],
        { 1: 'P', 4: '*', 18: 'G' },
    ), 'THE VAULT',
        { exit: { x: EXIT_X, y: 2 }, lives: 3, proves: ['swing', 'pursued'] }),

    // --------------------------------------------------------- level 4 ----
    // THE HANG VAULT — two lines, one way down. #11255 gap 3: the ask the
    // shelf never posed — a rope line you can ONLY enter by falling off the
    // line above. The col-9 ladder feeds the upper line (row 7); the lower
    // line (row 10, east half) is offset so the feed never crosses it: no
    // ladder reaches its hang row from below, so its only door is the drop —
    // let go over columns 12-17 and ropeCatch pockets you one cell under it.
    // The col-16 stub hangs from the lower line (top rung in its hang row,
    // two rungs, no floor foot): legal under the reachability law and a
    // one-way shortcut back to the east floor. Five nuggets ride the two
    // lines, one waits on the west floor — take all six and the hidden
    // ladder is the only way off the top of the screen.
    parse(vault(
        [
            ex(() => '.'),                                                    // 2
            ex(() => '.'),                                                    // 3
            ex(() => '.'),                                                    // 4
            ex(() => '.'),                                                    // 5
            ex(() => '.'),                                                    // 6
            ex((x) => (x >= 9 && x <= 17 ? '~' : '.')),                       // 7: the upper line
            ex((x) => (x === 9 ? '|' : (x === 11 || x === 14 || x === 15 ? '*' : '.'))),  // 8: feed top + gold aloft
            ex((x) => (x === 9 ? '|' : '.')),                                // 9: the feed
            ex((x) => (x === 9 ? '|' : (x >= 12 && x <= 20 ? '~' : '.'))),   // 10: the lower line (feed passes col 9)
            ex((x) => (x === 9 || x === 16 ? '|' : (x === 13 || x === 19 ? '*' : '.'))),  // 11: stub top + feed + gold below
            ex((x) => (x === 9 || x === 16 ? '|' : '.')),                    // 12: stub second rung + feed
            ex((x) => (x === 9 ? '|' : '.')),                                // 13: the feed
            ex((x) => (x === 9 ? '|' : '.')),                                // 14: the feed
        ],
        { 1: 'P', 4: '*', 24: 'G', 29: 'G' },
    ), 'THE HANG VAULT',
        { exit: { x: EXIT_X, y: 2 }, lives: 3, proves: ['grab', 'swing', 'pursued'] }),
]

export function buildLevel(idx) {
    const lv = LEVELS[idx % LEVELS.length]
    return { meta: lv, grid: lv.build() }
}
