// ARKANOID — round data. Every round is authored as ASCII so the harness
// (scripts/arkanoidcheck.mjs) can audit reachability before anyone plays:
//   '.' empty   '#' standard brick (1 hit)   's' silver (3 hits)   'g' gold (indestructible)
//   capsule carriers (each type ships EXACTLY once across the game):
//   'L' LASER  'S' SLOW  'D' DISRUPT(3 balls)   'C' CATCH  'B' BREAK  'E' EXPAND   '+' extra life
// The final round has no destructibles — it belongs to DOH.
//
// #12161 — speedBias: the cabinet did not start every stage at the same
// tempo. Each round's authored bias (px/tick, added to baseSpeed + the linear
// round step) is where that stage's ball starts; the within-round chew/back-
// wall ramp (sim.js) then tightens the grip from there. Round 1 is the
// baseline (0) — the opening stage is the reference tempo.

export const COLS = 15

export const ROUNDS = [
    {
        name: 'ROUND 1',
        gates: [80, 176],
        enemyPeriod: 900,
        enemyCap: 2,
        speedBias: 0, // #12161 — the opening stage is the baseline tempo
        rows: [
            '#g##L#####S##g#',
            '#g###g###g###g#',
            '#g###g#Dg###g##',
        ],
    },
    {
        name: 'ROUND 2',
        gates: [64, 192],
        enemyPeriod: 760,
        enemyCap: 3,
        speedBias: 0.16, // #12161 — starts faster
        rows: [
            '......#C#......',
            '.....#sBs#.....',
            '....#s###s#....',
            '...#s#E##s#....',
            '..#s#.....#s#..',
        ],
    },
    {
        name: 'ROUND 3',
        gates: [48, 208],
        enemyPeriod: 640,
        enemyCap: 3,
        speedBias: -0.10, // #12161 — starts slower
        rows: [
            '.######.######.',
            '.g#s#s#+#s#s#g.',
            '.g#.........#g.',
            '.g#s#s###s#s#g.',
            '.g...........g.',
        ],
    },
    {
        name: 'ROUND 4',
        gates: [128],
        enemyPeriod: 520,
        enemyCap: 4,
        speedBias: 0.22, // #12161 — the silver fortress runs hot
        rows: [
            '#s#s#s#s#s#s#s#',
            's#s#s#s#s#s#s#s',
            '#s#s#s#s#s#s#s#',
            'sssssssssssssss',
        ],
    },
    {
        name: 'ROUND 5',
        gates: [56, 200],
        enemyPeriod: 460,
        enemyCap: 4,
        speedBias: -0.12, // #12161 — starts slower
        rows: [
            'g#g#g#g#g#g#g#g',
            '#s###s###s###s#',
            '##s###s###s###s',
            '#s###s###s###s#',
            '##s###s###s###s',
        ],
    },
    {
        name: 'ROUND 6',
        gates: [48, 128, 208],
        enemyPeriod: 380,
        enemyCap: 5,
        speedBias: 0.18, // #12161 — the last wall runs hot
        rows: [
            'g#g#g#g#g#g#g#g',
            '#s#s#s#s#s#s#s#',
            '###############',
            '#s#s#s#s#s#s#s#',
            '###############',
        ],
    },
    {
        name: 'DOH',
        boss: true,
        gates: [48, 208],
        enemyPeriod: 620,
        enemyCap: 2,
        speedBias: 0.26, // #12161 — the boss feels urgent
        rows: [
            'gg...........gg',
        ],
    },
]
