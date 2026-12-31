// TEN-DEEP — floor generation. Pure and seeded: mulberry32 lives here and is
// the ONLY dice in the game; Math.random is banned at the door by tendeepcheck.
// Floors are carved as a randomized DFS maze on odd cells, then BRAIDED
// (dead ends punched into loops) — a maze is a tree, so by construction every
// open cell is reachable from the entrance. tendeepcheck re-proves that with its
// own BFS anyway: the generator may never referee its own work.
//
// Everything the campaign consumes is PLACED, never rolled: stairs at the
// far end, potions and MP-springs on real cells, ambushes as NAMED tiles
// (stepping on one fires a fixed group, once), and TRAPS as hidden plates
// (#11034 — one-shot, ledger-booked damage, disarmed on trigger, seeded off
// the solver's proven path so the campaign and slack proofs ride). A slack
// supply is a placeable tile so the harness can physically remove one and
// re-prove the win.
//
// The world is ours: TEN DEEPS below a fallen keep, each a seeded maze with
// its own keeper bestiary, the Hollow King on the last.

export const SIZE = 19

export function mulberry32(seed) {
    let a = seed >>> 0
    return () => {
        a |= 0; a = (a + 0x6d2b79f5) | 0
        let t = Math.imul(a ^ (a >>> 15), 1 | a)
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
}

export const MOBS = {
    RAT:      { name: 'Cave Rat',       hp: 12, atk: 6,  def: 1, spd: 6, xp: 24,   art: 'rat' },
    SNAKE:    { name: 'Mire Adder',     hp: 16, atk: 7,  def: 2, spd: 7, xp: 34,   art: 'snake' },
    GOBLIN:   { name: 'Rag Goblin',     hp: 22, atk: 9,  def: 3, spd: 4, xp: 58,   art: 'goblin' },
    SKELET:   { name: 'Bone Sentry',    hp: 28, atk: 10, def: 4, spd: 5, xp: 86,   art: 'skelet' },
    WRAITH:   { name: 'Pale Wraith',    hp: 26, atk: 12, def: 3, spd: 8, xp: 120,  art: 'wraith' },
    GHOUL:    { name: 'Grave Ghoul',    hp: 34, atk: 11, def: 3, spd: 5, xp: 110,  art: 'ghoul' },
    TROLL:    { name: 'Bog Troll',      hp: 48, atk: 13, def: 5, spd: 3, xp: 150,  art: 'troll' },
    MINOTAUR: { name: 'Minotauros',     hp: 58, atk: 15, def: 5, spd: 6, xp: 210,  art: 'minotaur' },
    WYRM:     { name: 'Deep Wyrm',      hp: 70, atk: 17, def: 6, spd: 7, xp: 300,  art: 'wyrm' },
    KING:     { name: 'THE HOLLOW KING', hp: 340, atk: 22, def: 8, spd: 6, xp: 5000, art: 'king' },
}

// Ten seeded deeps. Names, monsters, layouts and story are original work.
// The ramp is deliberate: each deep's mix steps above the last so XP and the
// spring/potion economy carry a party from 36-hp novices to king-slayers.
export const FLOORS = [
    {
        name: 'DEEP 1 — RAT CELLAR', seed: 1337, traps: 2, doors: 1,
        groups: [['RAT', 'RAT', 'RAT', 'RAT'], ['SNAKE', 'SNAKE', 'SNAKE'], ['GOBLIN', 'GOBLIN', 'RAT', 'RAT'], ['SNAKE', 'SNAKE', 'RAT'], ['GOBLIN', 'SNAKE', 'SNAKE', 'RAT'], ['GOBLIN', 'GOBLIN', 'GOBLIN']],
        ambushes: 7, pots: 3, springs: 1,
    },
    {
        name: 'DEEP 2 — GOBLIN RENTS', seed: 4711, traps: 2, doors: 1,
        groups: [['SKELET', 'SKELET', 'SKELET'], ['GOBLIN', 'GOBLIN', 'SKELET', 'SNAKE'], ['SNAKE', 'SNAKE', 'SNAKE', 'SNAKE'], ['SKELET', 'WRAITH'], ['GOBLIN', 'SKELET', 'SKELET', 'RAT', 'RAT'], ['WRAITH', 'SNAKE', 'SNAKE'], ['SKELET', 'SKELET', 'SKELET', 'SKELET']],
        ambushes: 8, pots: 3, springs: 2,
    },
    {
        name: 'DEEP 3 — HALL OF SENTRIES', seed: 90210, traps: 3, doors: 1,
        groups: [['WRAITH', 'WRAITH'], ['SKELET', 'SKELET', 'WRAITH'], ['WRAITH', 'SNAKE', 'SNAKE', 'SNAKE'], ['SKELET', 'WRAITH', 'GOBLIN', 'GOBLIN'], ['WRAITH', 'WRAITH', 'SNAKE'], ['GHOUL', 'SKELET', 'SKELET']],
        ambushes: 8, pots: 3, springs: 2,
    },
    {
        name: 'DEEP 4 — THE GNAWING PIT', seed: 20270, traps: 3, doors: 1,
        groups: [['GHOUL', 'GHOUL'], ['GHOUL', 'SKELET', 'SKELET', 'RAT'], ['WRAITH', 'GHOUL'], ['SKELET', 'SKELET', 'SKELET', 'SKELET'], ['GHOUL', 'WRAITH', 'SNAKE', 'SNAKE']],
        ambushes: 9, pots: 3, springs: 2,
    },
    {
        name: 'DEEP 5 — BOG OF TROLLS', seed: 55513, traps: 3, doors: 1,
        groups: [['TROLL', 'GHOUL'], ['TROLL', 'SKELET', 'SKELET'], ['WRAITH', 'WRAITH', 'GHOUL'], ['GHOUL', 'GHOUL', 'GHOUL'], ['TROLL', 'RAT', 'RAT', 'RAT', 'RAT'], ['WRAITH', 'GHOUL', 'SKELET']],
        ambushes: 9, pots: 3, springs: 2,
    },
    {
        name: 'DEEP 6 — THE GRINDING GALLERY', seed: 61742, traps: 4, doors: 1,
        groups: [['TROLL', 'TROLL'], ['MINOTAUR', 'GHOUL', 'GHOUL'], ['TROLL', 'WRAITH', 'SKELET', 'SKELET'], ['MINOTAUR', 'SKELET', 'SKELET'], ['GHOUL', 'GHOUL', 'WRAITH', 'WRAITH']],
        ambushes: 9, pots: 3, springs: 2,
    },
    {
        name: 'DEEP 7 — LABYRINTH OF HORNS', seed: 77301, traps: 4, doors: 1,
        groups: [['MINOTAUR', 'TROLL'], ['MINOTAUR', 'WRAITH', 'WRAITH'], ['TROLL', 'TROLL', 'GHOUL', 'GHOUL'], ['MINOTAUR', 'MINOTAUR'], ['WRAITH', 'WRAITH', 'WRAITH', 'SKELET']],
        ambushes: 9, pots: 2, springs: 2,
    },
    {
        name: 'DEEP 8 — THE MOLT HALL', seed: 80817, traps: 4, doors: 1,
        groups: [['WYRM', 'MINOTAUR'], ['WYRM', 'GHOUL', 'GHOUL', 'GHOUL'], ['TROLL', 'TROLL', 'TROLL', 'WRAITH'], ['MINOTAUR', 'WRAITH', 'SKELET', 'SKELET', 'SKELET']],
        ambushes: 10, pots: 2, springs: 2,
    },
    {
        name: 'DEEP 9 — GATE OF WYRMS', seed: 91919, traps: 5, doors: 1,
        groups: [['WYRM', 'WYRM'], ['WYRM', 'WRAITH', 'WRAITH'], ['MINOTAUR', 'MINOTAUR', 'GHOUL', 'GHOUL'], ['WYRM', 'TROLL', 'SKELET', 'SKELET'], ['WRAITH', 'WRAITH', 'WRAITH', 'WRAITH']],
        ambushes: 10, pots: 2, springs: 3,
    },
    {
        name: 'DEEP 10 — THRONE OF THE HOLLOW KING', seed: 10010, traps: 5, doors: 1,
        groups: [['WYRM', 'WRAITH', 'WRAITH'], ['MINOTAUR', 'MINOTAUR', 'MINOTAUR'], ['WYRM', 'GHOUL', 'GHOUL', 'GHOUL'], ['WRAITH', 'WRAITH', 'WYRM'], ['TROLL', 'TROLL', 'TROLL', 'TROLL']],
        ambushes: 8, pots: 2, springs: 3,
    },
]

const idx = (x, y) => y * SIZE + x

// The solver's own legal walk, stone by stone (solver.js `toward`: BFS seeded
// AT THE GOALS, direction order d=0..3 = E,S,W,N — mirrored here because
// sim.js owns those vectors and dungeon.js may not import in a circle). The
// campaign proof and every slack re-proof walk exactly this line; a trap under
// it would tax a proof that shipped as proof. tendsppcheck re-walks it
// independently and pins the overlap at zero (#11034).
function solverPath(grid, gx, gy) {
    const prev = new Int32Array(SIZE * SIZE).fill(-2)   // -2 = unvisited, -1 = root
    const s = idx(gx, gy)
    prev[s] = -1
    const q = [[gx, gy]]
    for (let qi = 0; qi < q.length; qi++) {
        const [cx, cy] = q[qi]
        for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
            const nx = cx + dx, ny = cy + dy
            const t = idx(nx, ny)
            if (nx < 0 || ny < 0 || nx >= SIZE || ny >= SIZE || grid[t] === 1 || prev[t] !== -2) continue
            prev[t] = idx(cx, cy)
            q.push([nx, ny])
        }
    }
    const onPath = new Set()
    let k = idx(1, 1)                                   // the entrance is the walk's start
    while (k !== -1 && k !== -2) { onPath.add(k); k = prev[k] }
    return onPath
}

// The plate's own bite: deterministic from (seed, cell) — never rolled, never
// time. 4..12 HP: a real tax the ledger books, never an executioner.
function trapDmg(seed, x, y) {
    let h = seed >>> 0
    h = Math.imul(h ^ (x * 73856093), 2654435761) >>> 0
    h = Math.imul(h ^ (y * 68649287), 1597334677) >>> 0
    return 4 + (h % 9)
}

// #12866 — the pile's own worth: deterministic from (seed, cell), the plate's
// law turned into a gift. 15..50 coins: a real haul the ledger books, never a
// rolled windfall. Different multipliers than trapDmg so a pile and a plate on
// neighbouring cells never read alike.
function pileGold(seed, x, y) {
    let h = seed >>> 0
    h = Math.imul(h ^ (x * 52711), 2654435761) >>> 0
    h = Math.imul(h ^ (y * 2654435761), 1597334677) >>> 0
    return 15 + (h % 36)
}

export function genFloor(fi) {
    const def = FLOORS[fi]
    const rnd = mulberry32(def.seed)
    const grid = new Uint8Array(SIZE * SIZE).fill(1)
    const open = []
    const carve = (x, y) => { grid[idx(x, y)] = 0; open.push([x, y]) }
    // randomized DFS maze on odd cells; walls between live at even coords
    const stack = [[1, 1]]
    const seen = new Set([idx(1, 1)])
    grid[idx(1, 1)] = 0
    const DIRS = [[2, 0], [-2, 0], [0, 2], [0, -2]]
    while (stack.length) {
        const [cx, cy] = stack[stack.length - 1]
        const shuffled = DIRS.slice()
        for (let si = shuffled.length - 1; si > 0; si--) {
            const j = Math.floor(rnd() * (si + 1))
            const tmp = shuffled[si]; shuffled[si] = shuffled[j]; shuffled[j] = tmp
        }
        let moved = false
        for (const [dx, dy] of shuffled) {
            const nx = cx + dx, ny = cy + dy
            if (nx < 1 || ny < 1 || nx >= SIZE - 1 || ny >= SIZE - 1 || seen.has(idx(nx, ny))) continue
            seen.add(idx(nx, ny))
            grid[idx(cx + dx / 2, cy + dy / 2)] = 0
            carve(nx, ny)
            stack.push([nx, ny])
            moved = true
            break
        }
        if (!moved) stack.pop()
    }
    // braid: punch ~40% of dead ends into loops so the keep breathes
    for (let y = 1; y < SIZE - 1; y += 2) {
        for (let x = 1; x < SIZE - 1; x += 2) {
            const n = [[2, 0], [-2, 0], [0, 2], [0, -2]].filter(([dx, dy]) => grid[idx(x + dx / 2, y + dy / 2)] === 0).length
            if (n === 1 && rnd() < 0.4) {
                const wall = DIRS.filter(([dx, dy]) => {
                    const wx = x + dx / 2, wy = y + dy / 2, nx = x + dx, ny = y + dy
                    return wx >= 1 && wy >= 1 && wx < SIZE - 1 && wy < SIZE - 1 && nx >= 1 && ny >= 1 && nx < SIZE - 1 && ny < SIZE - 1 && grid[idx(wx, wy)] === 1
                })
                if (wall.length) {
                    const [dx, dy] = wall[Math.floor(rnd() * wall.length)]
                    grid[idx(x + dx / 2, y + dy / 2)] = 0
                }
            }
        }
    }

    // BFS distances from the entrance — placement and the audit share nothing,
    // but the generator uses this for sane distances only.
    const dist = new Int32Array(SIZE * SIZE).fill(-1)
    dist[idx(1, 1)] = 0
    const q = [[1, 1]]
    for (let qi = 0; qi < q.length; qi++) {
        const [cx, cy] = q[qi]
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const nx = cx + dx, ny = cy + dy
            if (grid[idx(nx, ny)] === 0 && dist[idx(nx, ny)] < 0) {
                dist[idx(nx, ny)] = dist[idx(cx, cy)] + 1
                q.push([nx, ny])
            }
        }
    }
    const cells = open.filter(([x, y]) => dist[idx(x, y)] >= 0)
    const maxD = Math.max(...cells.map(([x, y]) => dist[idx(x, y)]))
    const used = new Set([idx(1, 1)])

    // stairs (or the throne) at the far end
    const far = cells.filter(([x, y]) => dist[idx(x, y)] >= maxD - 2 && !used.has(idx(x, y)))
    const end = far[Math.floor(rnd() * far.length)]
    used.add(idx(end[0], end[1]))
    const throne = fi === FLOORS.length - 1

    // supplies mid-depth: sort by distance, sample the 0.35..0.9 band
    const byDist = cells.slice().sort((a, b) => dist[idx(a[0], a[1])] - dist[idx(b[0], b[1])])
    const pick = (bandLo, bandHi, n) => {
        const lo = Math.floor(byDist.length * bandLo), hi = Math.floor(byDist.length * bandHi)
        const out = []
        for (let i = 0; i < n && lo + i < hi; i++) {
            let c = null
            for (let tries = 0; tries < 24; tries++) {
                const cand = byDist[lo + Math.floor(rnd() * (hi - lo))]
                if (cand && !used.has(idx(cand[0], cand[1]))) { c = cand; break }
            }
            if (!c) continue
            used.add(idx(c[0], c[1]))
            out.push({ x: c[0], y: c[1] })
        }
        return out
    }
    const pots = pick(0.35, 0.95, def.pots)
    const springs = pick(0.4, 0.95, def.springs)
    const ambushes = []
    const groupPool = def.groups
    const cand = cells.filter(([x, y]) => dist[idx(x, y)] >= 3 && !used.has(idx(x, y)))
    for (let i = 0; i < def.ambushes && cand.length; i++) {
        const c = cand[Math.floor(rnd() * cand.length)]
        cand.splice(cand.indexOf(c), 1)
        used.add(idx(c[0], c[1]))
        ambushes.push({ x: c[0], y: c[1], id: ambushes.length, group: groupPool[ambushes.length % groupPool.length] })
    }

    // #11034 — THE PLATES. Seeded after every other fixture so the existing
    // rnd() stream (and therefore every shipped layout) is untouched: traps
    // consume dice LAST. A plate sits on an open cell nothing else claimed,
    // at least three paces from the entrance, and NEVER on the solver's
    // proven path — the campaign and slack proofs walk that exact line and
    // must never meet a plate. One-shot and disarmed on trigger (sim.js).
    const onPath = solverPath(grid, end[0], end[1])
    const trapCells = []
    const tcand = cells.filter(([x, y]) => dist[idx(x, y)] >= 3 && !used.has(idx(x, y)) && !onPath.has(idx(x, y)))
    for (let i = 0; i < (def.traps || 0) && tcand.length; i++) {
        const c = tcand[Math.floor(rnd() * tcand.length)]
        tcand.splice(tcand.indexOf(c), 1)
        used.add(idx(c[0], c[1]))
        trapCells.push({ x: c[0], y: c[1], dmg: trapDmg(def.seed, c[0], c[1]) })
    }

    // #11050 — THE DOOR AND ITS KEY. Dice are consumed after the plates: the
    // shipped layouts (maze, supplies, ambushes, traps) are untouched. A
    // locked door is a WALL cell flanked by open cells on OPPOSITE sides — a
    // true passage between two corridors, never a false door into rock, and
    // by construction never on the solver's proven path (that walk visits
    // open cells only, the same off-path law the plates ride). Three paces
    // minimum from the entrance, measured by the door's open flanks. The
    // matching key sits on an open cell nothing else claimed, OFF the proven
    // path like the plates (the witness never pockets it, so every shipped
    // ledger total rides), and is reachable with every door closed: a door
    // only ever ADDS connectivity, so no seed can soft-lock (tendsdeepcheck
    // re-proves both with its own BFS — the generator may never referee).
    // One-shot and booked to the ledger (sim.js): walking into a locked door
    // with a key turns the lock; the opened door is floor from then on.
    const doorCells = []
    const keyCells = []
    for (let i = 0; i < (def.doors || 0); i++) {
        const dcand = []
        for (let y = 1; y < SIZE - 1; y++) {
            for (let x = 1; x < SIZE - 1; x++) {
                if (grid[idx(x, y)] !== 1) continue
                const ew = grid[idx(x - 1, y)] === 0 && grid[idx(x + 1, y)] === 0
                const ns = grid[idx(x, y - 1)] === 0 && grid[idx(x, y + 1)] === 0
                if (!ew && !ns) continue
                const flank = ew ? Math.min(dist[idx(x - 1, y)], dist[idx(x + 1, y)])
                    : Math.min(dist[idx(x, y - 1)], dist[idx(x, y + 1)])
                if (flank < 3 || flank < 0) continue
                dcand.push({ x, y })
            }
        }
        if (!dcand.length) break
        const dc = dcand[Math.floor(rnd() * dcand.length)]
        dcand.splice(dcand.indexOf(dc), 1)
        doorCells.push(dc)
    }
    if (doorCells.length) {
        const kcand = []
        for (const [x, y] of cells) {
            const t = idx(x, y)
            if (used.has(t) || onPath.has(t) || dist[t] < 3) continue
            kcand.push({ x, y })
        }
        if (kcand.length) {
            const kc = kcand[Math.floor(rnd() * kcand.length)]
            kcand.splice(kcand.indexOf(kc), 1)
            used.add(idx(kc.x, kc.y))
            keyCells.push(kc)
        }
    }

    // #12866 — THE PILES. Dice are consumed LAST, after the plates and the
    // locks: every shipped layout (maze, supplies, ambushes, traps, doors,
    // keys) keeps its rnd() stream untouched, so no proof moves. A pile sits
    // on an open cell nothing else claimed, three paces from the entrance, and
    // NEVER on the solver's proven path — the off-path law the plates and the
    // key ride, so the witness never pockets one and every shipped ledger
    // total rides. One-shot and booked to the ledger (sim.js): the step that
    // lands on it coins the purse. Wizardry's corridors glittered with floor
    // treasure; ours walked empty without these (scout round 2).
    const pileCells = []
    const pileWant = 2 + Math.floor(fi / 3)
    const pcand = cells.filter(([x, y]) => dist[idx(x, y)] >= 3 && !used.has(idx(x, y)) && !onPath.has(idx(x, y)))
    for (let i = 0; i < pileWant && pcand.length; i++) {
        const c = pcand[Math.floor(rnd() * pcand.length)]
        pcand.splice(pcand.indexOf(c), 1)
        used.add(idx(c[0], c[1]))
        pileCells.push({ x: c[0], y: c[1], gold: pileGold(def.seed, c[0], c[1]) })
    }

    return {
        fi, name: def.name, grid, dist, maxD,
        entrance: { x: 1, y: 1, dir: 0 },
        stairs: throne ? null : { x: end[0], y: end[1] },
        throne: throne ? { x: end[0], y: end[1] } : null,
        pots, springs, ambushes, trapCells, doorCells, keyCells, pileCells,
        wall: (x, y) => x < 0 || y < 0 || x >= SIZE || y >= SIZE || grid[idx(x, y)] === 1,
    }
}
