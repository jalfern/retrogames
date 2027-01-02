// WORLD — Hyrule as data. 3x3 overworld screens around the classic World-1
// start, a sword cave, a bombable tree secret, a bomb shop, and a three-room
// Level-1. Everything the Node harness audits (screen graph, the load-bearing
// push-block lock, bomb walls vs bombs) reads from this file; the sim and the
// renderer never invent geography.
//
// Screens are 16x11 tiles of 16px (256x176 play field + 64px HUD = 256x240,
// the NES frame). Tiles:
//   . grass   , sand/dirt path   # tree      R rock/cliff   W water (wall —
//         #11245: with the raft, water is a deck for the PLAYER's move path
//         only; enemies, shots and the planner's BFS never sail)
//   f flower  g gravestone       C cave mouth (walk UP into it)
//   D dungeon door               S shop door T bombable tree secret
//   o dungeon floor  x dungeon wall  O open door  L locked door (needs switch)
//   B pushable block s switch tile   p smashable pot   F triforce pedestal
//   V bow cache (#11245 — the D1W annex holds the bow; take it by walking)
//   Y burnable tree (#11245 — the candle's flame eats it; a staircase opens)
//   G chasm (#11245 — the ladder's country: solid to everything; with the
//         ladder only the player's move path and knockback cross it, the
//         raft's sail law worn by a rift instead of a lake)
//
// Edge exits are EXPLICIT (col/row ranges): the graph the harness proves is
// the graph the player can actually walk.

export const TILE = 16
export const COLS = 16
export const ROWS = 11
export const PLAY_H = ROWS * TILE          // 176
export const HUD_H = 64
export const W = COLS * TILE               // 256
export const H = PLAY_H + HUD_H            // 240

export const WALLS_OVER = new Set(['#', 'R', 'W', 'g', 'Y', 'G']) // #11245: Y = the burnable tree — a tree until the candle eats it; solid() owns the burnt state. #11245 gap 5: G = the chasm — a wall to the planner's BFS and every enemy, crossed by Link alone with the ladder
export const WALLS_DUNGEON = new Set(['x'])
export const SOLID_SHOP = new Set(['R'])

export function isWall(ch, kind) {
    if (ch === undefined) return true
    if (kind === 'dungeon') return WALLS_DUNGEON.has(ch) || ch === 'L'
    if (kind === 'shop') return SOLID_SHOP.has(ch)
    return WALLS_OVER.has(ch)
}

export const SCREENS = {
    '1,1': {
        name: 'START',
        rows: [
            '#.............#.',
            '....f.........f.',
            '.........,RRRRRR',
            '....,....,RRRRRR',
            '....,..,..RCCR.R',
            '....,.........f.',
            '...f..#.........',
            '....,......f....',
            '.#..,...#.......',
            '....,.f.........',
            '................',
        ],
        up: { to: '1,0', cols: [3, 10] },
        down: { to: '1,2', cols: [3, 10] },
        left: { to: '0,1', rows: [3, 7] },
        right: { to: '2,1', rows: [5, 7] },
        cave: { to: 'CAVE_SWORD', at: [12, 4] },
        // #6946 first-time pass: the start screen spawned Link at (7,5) with an
        // octorok two tiles below and a blue octorok two tiles right — a player
        // could be hit (and the cave mouth at (12,4) was in the octoroks'
        // roaming lane) within a second of the first frame. Park the cast in
        // the far corners, >=4 tiles from both the spawn and the cave mouth.
        enemies: [
            { type: 'octorok', x: 2, y: 9, i: 0 },
            { type: 'octorok', x: 14, y: 9, i: 1 },
            { type: 'blueoc', x: 2, y: 1, i: 2 },
            // #13524: both START placements carry a five now — the walked
            // route (phases 3/4/6/8) steps on all four pay tiles and the
            // four fives ARE the 20-rupee bomb fare, end to end, no farming.
            { type: 'rupee', x: 5, y: 8, worth: 5 },
            { type: 'rupee', x: 14, y: 1, worth: 5 },
        ],
    },
    '1,0': {
        name: 'DOOR CLIFFS',
        rows: [
            'RRRRRRRDRRRRRRRR',
            '................',
            '..f....,........',
            '......R,....#...',
            '......R,..,.....',
            '....f..,..,.....',
            '......#...,.....',
            '..#........f....',
            '....,....#......',
            '....,.f.........',
            '................',
        ],
        down: { to: '1,1', cols: [3, 10] },
        left: { to: '0,0', rows: [4, 7] },
        right: { to: '2,0', rows: [4, 7] },
        door: { to: 'D0', at: [7, 0] },
        enemies: [
            { type: 'octorok', x: 3, y: 6, i: 0 },
            { type: 'blueoc', x: 12, y: 5, i: 1 },
            { type: 'octorok', x: 10, y: 8, i: 2 },
            { type: 'rupee', x: 1, y: 3, worth: 5 },
        ],
    },
    '0,0': {
        name: 'LAKE SHORE',
        rows: [
            '.....WWW........',
            '..f.WWWWW.......',
            '....WWWWW#......',
            '..#.WWWWW....f..',
            '......#....R....',
            '.....,..,.......',
            '....f....f......',
            '..#....#........',
            '....,......#....',
            '....,.f.........',
            '................',
        ],
        down: { to: '0,1', cols: [7, 13] },
        right: { to: '1,0', rows: [4, 7] },
        enemies: [
            { type: 'tektite', x: 6, y: 4, i: 0 },
            { type: 'tektite', x: 11, y: 6, i: 1 },
            { type: 'zol', x: 2, y: 6, i: 2 },
            { type: 'rupee', x: 6, y: 9, worth: 1 },
        ],
    },
    '2,0': {
        name: 'NORTHERN FLATS',
        // #11245 gap 5: the chasm glade — the ladder's prize. A 2x2 grass
        // pocket in the northeast corner, ringed by chasm tiles (G) on the
        // west and south and sealed by the screen's north and east edge, so
        // the only way in is across the rift. The heart container inside is
        // what the ladder buys — the port's prize idiom for a locked glade
        // (the candle's CAVE_HEART, the raft's islet). Optional content: the
        // planner's BFS walls G like every other overworld wall, so the
        // proven route never depends on it.
        rows: [
            '.............G,,',
            '...f.....f...G,,',
            '......#......GGG',
            '.....,..,...f...',
            '..#..,..,...,...',
            '.....,..#.......',
            '........f.......',
            '....#......#....',
            '..f....,........',
            '....,.f.........',
            '................',
        ],
        container: [14, 1], // #11245 gap 5: the glade's heart container — the ladder's prize
        down: { to: '2,1', cols: [3, 10] },
        left: { to: '1,0', rows: [4, 7] },
        enemies: [
            { type: 'blueoc', x: 4, y: 3, i: 0 },
            { type: 'moblin', x: 11, y: 3, i: 1 },
            { type: 'moblin', x: 12, y: 8, i: 2 },
            { type: 'rupee', x: 8, y: 6, worth: 1 },
        ],
    },
    '0,1': {
        name: 'WEST FOREST',
        rows: [
            'RRRRCR#.........',
            '....T....#......',
            '..Y....f........',
            '....,.....f.....',
            '.f..,..,...#....',
            '....,..#........',
            '...#....f..#....',
            '..f.....,.......',
            '....,......f....',
            '....,...........',
            '....,...........',
        ],
        up: { to: '0,0', cols: [7, 13] },
        down: { to: '0,2', cols: [6, 6] },
        right: { to: '1,1', rows: [3, 7] },
        secret: { crack: [4, 1], cave: { to: 'CAVE_BOMBS', at: [4, 0] } },
        // #11245: the candle's secret — the burnable tree at (2,2) (the tree
        // the old rupee used to hide under, #11270) opens a staircase to
        // CAVE_HEART. Optional content, the same law as the L door: the
        // planner's BFS never enters a locked edge, so the proven route
        // never depends on it.
        burnSecret: { at: [2, 2], cave: { to: 'CAVE_HEART', at: [6, 8] } },
        enemies: [
            { type: 'zol', x: 8, y: 4, i: 0 },
            { type: 'zol', x: 10, y: 7, i: 1 },
            { type: 'octorok', x: 6, y: 9, i: 2 },
            // (3,3) is the open tile beside the tree at (2,2) — the rupee used
            // to be authored under that tree, unreachable on foot (#11270).
            { type: 'rupee', x: 3, y: 3, worth: 1 },
        ],
    },
    '2,1': {
        name: 'TEKTITE FLATS',
        rows: [
            '..............#.',
            '....f......#....',
            '..#.............',
            '.....,....f.....',
            '......,..#......',
            '..f.....,.......',
            '...#......f.....',
            '......#.........',
            '....f....#......',
            '..#........f....',
            '................',
        ],
        up: { to: '2,0', cols: [3, 10] },
        down: { to: '2,2', cols: [3, 10] },
        left: { to: '1,1', rows: [5, 7] },
        enemies: [
            { type: 'tektite', x: 7, y: 4, i: 0 },
            { type: 'tektite', x: 10, y: 7, i: 1 },
            { type: 'tektite', x: 4, y: 8, i: 2 },
            { type: 'moblin', x: 12, y: 2, i: 3 },
            { type: 'rupee', x: 13, y: 9, worth: 5 },
        ],
    },
    '0,2': {
        name: 'SHOP YARD',
        rows: [
            '..RRRR.RRRRRRRR.',
            '..RRRS.RRRRRRRR.',
            '......,.........',
            '..f...,...f.....',
            '..#...,.........',
            '.....#..#....#..',
            '..f........f....',
            '..#...........#.',
            '....,.....#.....',
            '....,.f.........',
            '................',
        ],
        // #11245: the north exit mirrors WEST FOREST's south exit (cols [6,6]
        // both sides). It used to point at 0,0 LAKE SHORE, so walking north
        // out of the yard skipped the forest you came from and landed on the
        // lake shore — a broken mirror pair, not a shortcut.
        up: { to: '0,1', cols: [6, 6] },
        right: { to: '1,2', cols: [3, 10] },
        shop: { to: 'SHOP', at: [5, 1] },
        enemies: [
            { type: 'octorok', x: 10, y: 5, i: 0 },
            { type: 'blueoc', x: 12, y: 7, i: 1 },
            // #13524: the yard pays the last installment before the counter —
            // its placement was a single rupee when bombs cost 8; at the
            // original's 20 it carries a five, and a second five waits east as
            // exploration slack for players who leave the walked route.
            { type: 'rupee', x: 8, y: 3, worth: 5 },
            { type: 'rupee', x: 13, y: 8, worth: 5 },
        ],
    },
    '1,2': {
        name: 'GRAVEYARD',
        rows: [
            '................',
            '.g..g..f...g..g.',
            '................',
            '..f...#....f....',
            '....,..#........',
            '..#.............',
            '...g.....g......',
            '..f......#......',
            '....,......#....',
            '..#,.f..........',
            '....,...........',
        ],
        up: { to: '1,1', cols: [3, 10] },
        left: { to: '0,2', rows: [4, 8] },
        right: { to: '2,2', rows: [4, 8] },
        enemies: [
            { type: 'keese', x: 4, y: 3, i: 0 },
            { type: 'keese', x: 9, y: 2, i: 1 },
            { type: 'keese', x: 12, y: 5, i: 2 },
            { type: 'zol', x: 7, y: 7, i: 3 },
            { type: 'rupee', x: 6, y: 6, worth: 5 },
            // #13524: the price of bombs is the original's 20 now, and the
            // graveyard is the first pay screen on the route — a second
            // five-rupee placement (the original's screens carry several) so
            // the walked route earns the trade without farming kills.
            { type: 'rupee', x: 13, y: 2, worth: 5 },
        ],
    },
    '2,2': {
        name: 'SOUTH SHORE',
        // #11245: the islet — one dirt tile at (7,4) inside the lake, ringed
        // by water on all four sides. On foot it is unreachable; with the raft
        // it is a destination. The heart container on it is the prize the raft
        // buys (README records the port move — the original's containers live
        // in dungeons, and this port's lakes are landlocked).
        rows: [
            '.....#......f...',
            '..f....#........',
            '......WWWW......',
            '..#..WWWWW..#...',
            '..f.WWW,WW......',
            '....WWWWW#..f...',
            '...#.....,......',
            '......f..,....#.',
            '..#.....,..f....',
            '......#..,......',
            '................',
        ],
        container: [7, 4], // #11245: the islet's heart container — the raft's prize
        up: { to: '2,1', cols: [3, 10] },
        left: { to: '1,2', rows: [4, 8] },
        enemies: [
            // #11245: the charging `dog` was the port's own invention — the
            // 1986 cabinet has no such enemy; an octorok patrols here instead.
            { type: 'octorok', x: 12, y: 1, i: 0 },
            { type: 'blueoc', x: 3, y: 7, i: 1 },
            { type: 'moblin', x: 9, y: 9, i: 2 },
            { type: 'rupee', x: 8, y: 10, worth: 1 },
        ],
    },
}

for (const s of Object.values(SCREENS)) s.kind = 'over'

export const INTERIORS = {
    CAVE_SWORD: {
        kind: 'shop', name: 'SWORD CAVE',
        rows: [
            'RRRRRRRRRRRRRRRR',
            'RR............RR',
            'R..............R',
            'R..............R',
            'R.....K........R',
            'R..............R',
            'R..............R',
            'RR............RR',
            'RRR..........RRR',
            'RRR,,......,,RRR',
            'RRR,,,,,,,,,RRRR',
        ],
        exit: { to: '1,1', c: 12, r: 5 },
        talk: { at: [6, 4], who: 'old', lines: ['IT\'S DANGEROUS TO GO ALONE!', 'TAKE THIS.'], gives: 'sword' },
    },
    CAVE_BOMBS: {
        kind: 'shop', name: 'SECRET CAVE',
        rows: [
            'RRRRRRRRRRRRRRRR',
            'RR............RR',
            'R..............R',
            'R.....K........R',
            'R..............R',
            'R..............R',
            'RR............RR',
            'RRR..........RRR',
            'RRR,,......,,RRR',
            'RRR,,,,,,,,,RRRR',
            'RRR,,,,,,,,,RRRR',
        ],
        exit: { to: '0,1', c: 4, r: 2 },
        talk: { at: [6, 3], who: 'old', lines: ['TAKE THIS.', 'AND USE IT WELL.'], gives: 'bombs5' },
    },
    // #11245: the candle's secret room — the burnt tree in WEST FOREST is a
    // staircase down to a heart container (the original's burnt-bush stairs,
    // H4's heart container room). No old man, no trade: just the prize.
    CAVE_HEART: {
        kind: 'shop', name: 'SECRET CAVE',
        rows: [
            'RRRRRRRRRRRRRRRR',
            'RR............RR',
            'R..............R',
            'R..............R',
            'R..............R',
            'R..............R',
            'RR............RR',
            'RRR..........RRR',
            'RRR,,......,,RRR',
            'RRR,,,,,,,,,RRRR',
            'RRR,,,,,,,,,RRRR',
        ],
        container: [7, 5],
        exit: { to: '0,1', c: 2, r: 3 },
    },
    SHOP: {
        kind: 'shop', name: 'BOMB SHOP',
        rows: [
            'RRRRRRRRRRRRRRRR',
            'RR............RR',
            'R..............R',
            'R.....K........R',
            'R..............R',
            'R..............R',
            'RR............RR',
            'RRR..........RRR',
            'RRR,,......,,RRR',
            'RRR,,,,,,,,,RRRR',
            'RRR,,,,,,,,,RRRR',
        ],
        exit: { to: '0,2', c: 5, r: 2 },
        // #6977: the shopkeeper quotes the price the sim actually charges
        // (CFG.shopPrice in sim.js) — it said "15 RUPEES" while the trade ran
        // at 8, so a player holding the rupees the authored route earns walked
        // away from an affordable trade. zeldacheck now pins spoken ===
        // charged so the text and the mechanic can never drift again.
        // #13524: the price is the original's 20 — the whole economy was
        // rebuilt around it: the four route placements (START ×2, graveyard,
        // yard) each carry a five, so the walked route pays the fare exactly.
        talk: { at: [6, 3], who: 'shop', lines: ['BUY BOMBS!', '20 RUPEES.'], gives: 'buy' },
        // #11245: the arrow trade — the cabinet sells arrows for 80 rupees and
        // then spends one rupee per shot. The original's menu shows both goods
        // at once; this port's merchant trades in sequence (the bomb trade was
        // already one-shot) and closes once both are done. Same law as #6977:
        // the spoken price IS the charged price — zeldacheck §6b pins both.
        talk2: { at: [6, 3], who: 'shop', lines: ['BUY ARROWS!', '80 RUPEES.'], gives: 'arrows' },
        // #11245: the candle trade — the cabinet sells the blue candle for 60
        // rupees (the original's price). Same law as the other two: the
        // spoken price IS the charged price, zeldacheck pins both.
        talk3: { at: [6, 3], who: 'shop', lines: ['BUY CANDLE!', '60 RUPEES.'], gives: 'candle' },
    },
    // ---- level 1 ------------------------------------------------------------
    D0: {
        kind: 'dungeon', name: 'LEVEL-1',
        rows: [
            // #11283: the top gap carries the O door tiles — without them the
            // `up` edge was dead data (dungeons have no edge-walking, only
            // door tiles) and the route could enter D0 through the cliff door
            // but never climb to D1. The gap has been floor-only since the
            // dungeon landed (c39040e); the win proof never once ran past it.
            'xxxxxxxOOxxxxxxx',
            'xo....xx....p.ox',
            'xo....xx......ox',
            'xo............ox',
            'xo....xx......ox',
            'xo....xx......ox',
            'xo....xx......ox',
            'xo......xx....ox',
            'xo.p....xx..p.ox',
            'xo............ox',
            'xxxxxxxOOxxxxxxx',
        ],
        down: { to: '1,0' },
        up: { to: 'D1' },
        enemies: [
            { type: 'keese', x: 3, y: 2, i: 0 },
            { type: 'keese', x: 12, y: 2, i: 1 },
            { type: 'keese', x: 8, y: 6, i: 2 },
        ],
        container: [10, 5],
    },
    D1: {
        kind: 'dungeon', name: 'LEVEL-1',
        rows: [
            'xxxxxxxxxxxxxxxx',
            'xo.....xx.....ox',
            'xp.....xx...p.ox',
            'xo....s.......ox',
            'Lo.............O',
            'Lo....B...xx...O',
            'xo........xx..ox',
            'xo...xx.......ox',
            'xp...xx.....p.ox',
            'xo............ox',
            'xxxxxxxOOxxxxxxx',
        ],
        down: { to: 'D0' },
        east: { to: 'D2', locked: true },
        // #11282: the west L door — locked behind a key (the 1986 cabinet
        // gates its locked doors with small keys; the port's switch door
        // above stays the authored progression gate). The annex is OPTIONAL:
        // the planner's BFS sees L as a wall and the proven route never
        // enters D1W.
        west: { to: 'D1W', key: true },
        enemies: [
            { type: 'stalfos', x: 2, y: 2, i: 0 },
            { type: 'stalfos', x: 9, y: 8, i: 1 },
            { type: 'moblin', x: 2, y: 9, i: 2 },
        ],
    },
    // #11282: the treasure annex west of D1 — behind the key door, fixed
    // loot only (two pots on the POT_LOOT table + one authored 5-rupee
    // pile + the bow cache). Quiet by design: the reward IS the door — and
    // the bow (#11245) is the one treasure that stays behind for the
    // arrow-hunters: the original hides it under a push-block staircase,
    // this port sets it in the open annex, same optional-content law.
    D1W: {
        kind: 'dungeon', name: 'LEVEL-1',
        rows: [
            'xxxxxxxxxxxxxxxx',
            'xo............ox',
            'xo...p......p.ox',
            'xo............ox',
            'xo......V......O',
            'xo.............O',
            'xo............ox',
            'xo............ox',
            'xo............ox',
            'xo............ox',
            'xxxxxxxxxxxxxxxx',
        ],
        east: { to: 'D1' },
        enemies: [
            { type: 'rupee', x: 8, y: 5, worth: 5 },
        ],
    },
    D2: {
        kind: 'dungeon', name: 'LEVEL-1',
        rows: [
            'xxxxxxxxxxxxxxxx',
            'xo............ox',
            'xo..F.......p.ox',
            'xo..x.........ox',
            'Oo............ox',
            'Oo............ox',
            'xo..x.........ox',
            'xo..........p.ox',
            'xp........xx..ox',
            'xo.......xx...ox',
            'xxxxxxxxxxxxxxxx',
        ],
        west: { to: 'D1' },
        enemies: [
            { type: 'aquamentus', x: 11, y: 5, i: 0 },
        ],
    },
}

// The screen graph as data, so the harness can walk it without the sim.
export const GRAPH = []
for (const [id, s] of Object.entries(SCREENS)) {
    for (const dir of ['up', 'down', 'left', 'right']) {
        if (s[dir]) GRAPH.push({ from: id, dir, to: s[dir].to, span: s[dir].cols || s[dir].rows, lock: null })
    }
    if (s.cave) GRAPH.push({ from: id, dir: 'cave', to: s.cave.to, lock: null })
    if (s.secret) GRAPH.push({ from: id, dir: 'secret', to: s.secret.cave.to, lock: 'crack' })
    if (s.burnSecret) GRAPH.push({ from: id, dir: 'burn', to: s.burnSecret.cave.to, lock: 'burn' }) // #11245: locked like the crack — the planner never routes through it
    if (s.shop) GRAPH.push({ from: id, dir: 'shop', to: s.shop.to, lock: null })
}
for (const [id, s] of Object.entries(INTERIORS)) {
    if (s.exit) GRAPH.push({ from: id, dir: 'exit', to: s.exit.to, lock: null })
    for (const dir of ['up', 'down', 'left', 'right', 'east', 'west']) {
        if (s[dir]) GRAPH.push({ from: id, dir, to: s[dir].to, lock: s[dir].locked ? 'switch' : s[dir].key ? 'key' : null })
    }
}

export function screenOf(id) { return SCREENS[id] || INTERIORS[id] }
export function at(scr, c, r) { const row = scr.rows[r]; return row ? row[c] : undefined }
