// SIMCITY-MIN — the scenarios. Maps are carved ASCII (the IronKeep lesson:
// a leaking map is the default when you type walls; here a buildable tile is
// a dot you must earn power to). Terrain never moves; disasters are SCRIPTED
// (named year + named cell) so the sim has no dice to roll and citycheck can
// audit a scenario the way missilecheck audits a barrage.

export const W = 24
export const H = 16

// '~' water, '#' rock, '.' grass. Every row exactly W chars.
export const SCEN = [
    {
        name: 'RIVERBEND',
        tax: 7,
        funds: 1200,
        target: 420,
        deadline: 45,
        blurb: 'a green field and a slow river',
        map: [
            '........................',
            '........................',
            '..##....................',
            '..##....................',
            '........................',
            '........................',
            '........................',
            '........................',
            '........................',
            '................~~~.....',
            '..............~~~~~~....',
            '.............~~~~~~~~...',
            '.............~~~~~~~~~..',
            '..............~~~~~~~...',
            '................~~~~~...',
            '.................~~~....',
        ],
        // one mid-game fire down the growth corridor — map 1 used to have no
        // disasters at all, so stations were theatre here (and the fire
        // strikes the city where the city is, wherever that turns out).
        // Year 9: the competent city is mid-build when it strikes, seven
        // years of lead time for the station, and BEFORE a competent win.
        fires: [
            { year: 9, x: 13, y: 3 },
        ],
        // the surge of '16: the river overflows mid-game, well before the
        // deadline. The floodplain is the bank ring around this stretch —
        // water-touching cells within the radius. The competent city builds
        // on the north rows (citycheck pins that no flood ever touches it):
        // building by the water is a choice, and the +0.5 water income bonus
        // is the payoff it carries with it.
        floods: [
            { year: 16, x: 17, y: 12, r: 4 },
        ],
        // #6213 the quake — the original's fourth disaster, scripted like the
        // rest: one epicenter, one Chebyshev shake radius, one year. The zone
        // is the empty field SOUTH of the city rows, so a competent build
        // never feels it (citycheck pins that); the year before, the ground
        // stirs and the shell cracks the epicenter open as a warning.
        quake: { year: 12, x: 8, y: 7, r: 2 },
        tornado: null,
    },
    {
        name: 'SMOKESTACK',
        tax: 7,
        funds: 2000,
        target: 380,
        deadline: 52,
        blurb: 'industry pays — and burns',
        map: [
            '.~~~....................',
            '.~~~~...................',
            '..~~~...................',
            '..........#.............',
            '.........##.#...........',
            '........#####...........',
            '........#####...........',
            '.........###............',
            '.................#......',
            '................###.....',
            '................###.....',
            '................#.......',
            '........................',
            '........................',
            '........................',
            '........................',
        ],
        // two fires inside ONE station's reach (the station is the slack the
        // harness removes), and one late fire far across the map to prove the
        // second station earns its keep
        fires: [
            { year: 13, x: 11, y: 8 },
            { year: 22, x: 13, y: 12 },
            { year: 33, x: 19, y: 4 },
        ],
        // the surge of '18 lands between the first two fires: the factory
        // floor's creek overflows its banks. The floodplain is the ring
        // around the top-left water — the competent city builds on the south
        // rows and never meets it (citycheck pins that).
        floods: [
            { year: 18, x: 3, y: 1, r: 3 },
        ],
        // #6213 the quake opens in the north-east flats — rock and grass above
        // the smoke. The competent city builds south, by the avenue; the crack
        // warns a year ahead, and a city that listens never feels the shake.
        quake: { year: 10, x: 18, y: 5, r: 2 },
        tornado: null,
    },
    {
        name: 'EMBERFALL',
        tax: 7,
        funds: 2100,
        target: 440,
        deadline: 55,
        blurb: 'one river, two bridges, a funnel',
        // a derelict substation on the east bank from the town that failed
        // here before yours — one free plant, one stub of its private road
        seed: { plants: [[16, 6]], roads: [[15, 6], [17, 6]] },
        map: [
            '........................',
            '..........~~............',
            '..........~~............',
            '..........~~...##.......',
            '..........~~...##.......',
            '........................',
            '..........~~............',
            '..........~~............',
            '..........~~............',
            '........................',
            '..........~~............',
            '..........~~....#.......',
            '..........~~............',
            '..........~~............',
            '..........~~............',
            '........................',
        ],
        fires: [
            { year: 9, x: 4, y: 4 },
            { year: 19, x: 16, y: 7 },
            { year: 29, x: 17, y: 13 },
        ],
        // the surge of '15 rises on the SOUTH reach of the river, below both
        // bridges — the avenue row and the tornado row stay dry, and the
        // competent city (avenue row 5) never meets it (citycheck pins that).
        // The south bank is where a bold city reaches for the water bonus.
        floods: [
            { year: 15, x: 11, y: 13, r: 3 },
        ],
        // #6213 the quake opens under the south-west field — below the avenue,
        // west of the river. The competent city spans the bridges; the field
        // is where a bold city reaches for space, and the crack warns first.
        quake: { year: 20, x: 4, y: 12, r: 2 },
        // years 26..31, one cell per year across the lower bridge — it burns
        // every zone in a 3x3 footprint and cuts the road corridor the power
        // of the east side rides on (plants stand; roads do not).
        tornado: { startYear: 26, path: [[8, 9], [9, 9], [10, 9], [11, 9], [12, 9], [13, 9]] },
    },
]

export const terrainOf = (scenIdx) => {
    const rows = SCEN[scenIdx].map
    if (rows.some((r) => r.length !== W) || rows.length !== H) {
        throw new Error(`scenario ${scenIdx}: map must be ${H} rows of ${W} chars`)
    }
    return rows
}
