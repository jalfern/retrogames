// The wave scripts. Rows of kinds on a fixed slot grid — the entry
// choreography names and the dive roster all live here so the behavior
// tree stays a general mind and the waves stay a readable script.

export const COLS = 8
export const ROWS = 4

// THE HIVE SPACING (#12702 residual 2): sprites are 7–9px wide, so the old
// 22px pitch left ~15px of empty sky between neighbours and the settled rows
// read sparse against the look page's "hive of banded insects marching in
// formation". 18px pitch centers the grid on the player's lane (x = 112,
// pStartX) with equal 45px margins; 26px row pitch tightens the march
// vertically. Entry paths end on the slot (paths.js `end: 'slot'`), so the
// choreography follows the grid automatically; the dive cap (capFor) is
// roster-side and unaffected by spacing.
export const colX = (c) => 49 + c * 18
export const rowY = (r) => 56 + r * 26

// captives park in the bottom row, in this column order
export const CAPTIVE_COLS = [3, 4, 1, 6, 0, 7]

const row = (kind, r, c0, c1) => {
    const out = []
    for (let c = c0; c <= c1; c++) out.push({ kind, col: c, row: r })
    return out
}

// escorts: [{col, row, aboard}] fighters taken in earlier stages.
// THE TIERS (Namco 1981, #10768): SWARM (stage 1) is pure bee — the hive's
// gentle intro; from the second script on the FRONT line upgrades to the
// Butterfly (Ulysses) tier (80/160, one hit, jade wings) over the boss
// mid-tier. The scripts cycle forever, so the tiers climb with the convoy.
export const WAVES = [
    {
        name: 'SWARM',
        rows: [...row('bee', 0, 2, 5), ...row('bee', 1, 1, 6), ...row('bee', 2, 0, 7)],
        time: 2400,
    },
    {
        name: 'BOSSES',
        rows: [
            { kind: 'flag', col: 3, row: 0 }, { kind: 'flag', col: 4, row: 0 },
            ...row('boss', 1, 2, 5), ...row('butterfly', 2, 1, 6),
        ],
        time: 3300,
    },
    {
        name: 'GUARD',
        rows: [
            { kind: 'flag', col: 2, row: 0 }, { kind: 'flag', col: 5, row: 0 },
            ...row('boss', 1, 1, 6), ...row('butterfly', 2, 0, 7),
        ],
        time: 3400,
    },
]

// THE CHALLENGING STAGE (Namco 1981): 40 bees in five groups of eight fly
// straight through the sky — they never hold formation and never fire. The
// five groups are the five classic fly-through shapes (line, arc, wedge,
// column, ring), entered from alternating sides, staggered a group apart;
// each shape offsets its members' entry y so the group keeps its formation
// while it crosses.
export function buildChallenge() {
    const shapes = [
        // line: pure trail — the stagger alone spaces the eight
        () => ({ dx: 0, dy: 0 }),
        // arc: the group bulges upward as it crosses
        (m) => ({ dx: m * 3, dy: -Math.sin((m / 7) * Math.PI) * 26 }),
        // wedge: a V, point leading
        (m) => ({ dx: 0, dy: Math.abs(m - 3.5) * 8 - 14 }),
        // column: eight stacked, crossing as one file
        (m) => ({ dx: 0, dy: (m - 3.5) * 11 }),
        // ring: a loose oval of eight
        (m) => ({ dx: Math.cos((m / 8) * Math.PI * 2) * 12, dy: Math.sin((m / 8) * Math.PI * 2) * 10 }),
    ]
    const sides = [1, -1, 1, -1, 1]
    const out = []
    for (let g = 0; g < 5; g++) {
        for (let m = 0; m < 8; m++) {
            out.push({
                kind: 'bee', col: m, row: g, group: g, dir: sides[g],
                id: `ch-${g}-${m}`,
                y: 66 + g * 36 + shapes[g](m).dy,
                startTick: 6 + g * 90 + m * 7,
                entry: 'fly',
            })
        }
    }
    return out
}

export const entryName = (e) => {
    if (e.kind === 'captive') return e.col % 2 ? 'entryBeeR' : 'entryBeeL'
    if (e.kind === 'flag') return 'entryFlag'
    if (e.kind === 'boss') return e.col % 2 ? 'entryBossR' : 'entryBossL'
    return e.col % 2 ? 'entryBeeR' : 'entryBeeL'
}

// stage roster: slots, entry order. Group order = row, then column.
export function buildStage(w, escorts = []) {
    const meta = WAVES[w]
    const list = meta.rows.map((e) => ({ ...e }))
    for (const [i, esc] of escorts.entries()) {
        const c = CAPTIVE_COLS[i % CAPTIVE_COLS.length]
        list.push({ kind: 'captive', col: c, row: ROWS - 1, aboard: !!esc.aboard })
    }
    const byRow = [...new Set(list.map((e) => e.row))].sort((a, b) => a - b)
    const out = list.map((e, i) => ({
        ...e,
        id: `${w}-${i}`,
        y: rowY(e.row),
        startTick: 6 + byRow.indexOf(e.row) * 45 + (i % 8) * 6,
        entry: entryName(e),
    }))
    // THE CAPTOR PAIR (Namco 1981, #10768): every aboard captive is held by
    // a Boss Galaga — the pair dives together, and shooting the BOSS mid-dive
    // is the only rescue (shooting the captive itself is the loss). Round-
    // robin over the wave's bosses; a boss-less wave (SWARM) leaves the
    // captive unpaired — it dives alone (Rule 1) and no rescue window opens.
    const bosses = out.filter((e) => e.kind === 'boss')
    let bi = 0
    for (const e of out) {
        if (e.kind !== 'captive' || !e.aboard || !bosses.length) continue
        const boss = bosses[bi++ % bosses.length]
        e.captor = boss.id
        boss.holds = boss.holds || []
        boss.holds.push(e.id)
    }
    return out
}
