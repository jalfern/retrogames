// SMASH TV — room data. A grid under a 24px HUD strip; every room of the
// show runs the GW_BIG=24-column board — arenas wider than the screen, framed
// by the camera like the cabinet's 16:9 show (#1973 widened rooms 5/8, #2007
// widened the whole show, #2024 brought THE ANNOUNCER's finale onto it too).
// Rooms are generated deterministically from (seed, index): a wall pattern from
// a small pool (mirrored across the wide boards), crates with the weapon
// ladder, and an enemy roster that grows.
// Rooms 3 and 6 are BONUS rooms; room 8 is THE ANNOUNCER.

export const GW = 16, GH = 14, CELL = 16
export const GW_BIG = 24
export const HUD_H = 24
export const CW = 256, CH = 248
export const ARENA = { x0: 0, y0: HUD_H, x1: CW, y1: CH }

export const TOTAL_ROOMS = 9

// the show's boards: bigger rooms, bigger show (#1973). The cabinet rotated the
// WHOLE frame to 16:9, so the whole show runs the wide board (#2007) — and
// since #2024 that includes THE ANNOUNCER: he hosts the finale on the same
// floor as every other room. His readability never depended on the width but
// on the shot, so the host rides it — the boss law in sim.js keeps him fully
// framed for every camera position (he is TV; the camera never loses him).
export const BIG_ROOMS = new Set([0, 1, 2, 3, 4, 5, 6, 7, 8])
export const roomGw = (idx) => (BIG_ROOMS.has(idx) ? GW_BIG : GW)

// exit cells on the border ring (walk into one when the room falls to advance);
// the right door sits on the room's own border and the up/down doors centre on
// it, so wide rooms spread and standard rooms are byte-identical to before
export const exitsOf = (gw) => [
    { c: Math.floor(gw / 2), r: 0, side: 'up' },
    { c: Math.floor(gw / 2) - 1, r: GH - 1, side: 'down' },
    { c: 0, r: 7, side: 'left' },
    { c: gw - 1, r: 6, side: 'right' },
]
export const EXITS = exitsOf(GW)

// interior wall patterns (grid cells). Every pattern keeps the border ring and
// the exit mouths reachable.
const PATTERNS = [
    [[4, 3], [11, 3], [4, 10], [11, 10], [7, 6], [8, 7]],
    [[6, 5], [7, 5], [8, 5], [9, 5], [6, 8], [7, 8], [8, 8], [9, 8]],
    [[5, 3], [5, 4], [5, 9], [5, 10], [10, 3], [10, 4], [10, 9], [10, 10]],
    [[3, 3], [4, 3], [3, 4], [11, 3], [12, 3], [12, 4], [3, 9], [3, 10], [4, 10], [11, 10], [12, 10], [12, 9]],
]

export const WEAPONS = {
    twin: { name: 'TWIN PISTOLS', interval: 12, speed: 3.2, dmg: 1, pierce: 0, energy: 0 },
    gun: { name: 'MACHINE GUN', interval: 5, speed: 3.4, dmg: 1, pierce: 0, energy: 0 },
    spread: { name: 'SPREAD GUN', interval: 10, speed: 3.0, dmg: 1, pierce: 0, energy: 0 },
    laser: { name: 'LASER', interval: 16, speed: 5.2, dmg: 2, pierce: 1, energy: 2 },
    // the original's power-up ladder had five guns; #2032 completes it.
    // HEAT-SEEKER: one missile per shot, slow and self-homing — its lock curves
    // with a BOUNDED turn rate (sim.js), so it reads as guided, never as a
    // homing cheat; a clean sidestep still beats it, exactly like the cabinet.
    // FLAMER: a three-pellet puff of fire that burns through anything but
    // dies out after ~45 px — king at contact range, useless across the stage.
    homing: { name: 'HEAT-SEEKER', interval: 14, speed: 2.6, dmg: 2, pierce: 0, energy: 0 },
    flame: { name: 'FLAMER', interval: 5, speed: 2.2, dmg: 1, pierce: 1, energy: 0 },
}

export const ENEMIES = {
    walkcam: { hp: 1, speed: 0.45, pts: 50, kind: 'chaser' },
    runner: { hp: 1, speed: 0.85, pts: 100, kind: 'chaser' },
    turret: { hp: 2, speed: 0, pts: 150, kind: 'turret', cd: 95 },
    thrower: { hp: 2, speed: 0.35, pts: 200, kind: 'thrower', cd: 110 },
    heavy: { hp: 5, speed: 0.3, pts: 300, kind: 'heavy', cd: 120 },
    // #13305 gap 1 — the cabinet's orb-train / blade-worm family: a chain of
    // segments that snakes across the board. The head weaves toward the nearest
    // seat; the body IS the head's trail, sampled back at TRAIN_GAP ticks so
    // the segments ride the path the head actually took (walls and all). One
    // hit to the head shatters the whole train — the body is the trail, and a
    // trail has no second end. Rooms wire it in the next stage; the law and
    // its pin land first so the family is provable before it is staged.
    train: { hp: 1, speed: 0.5, pts: 125, kind: 'train', segs: 4 },
    // #13305 gap 1 — the cabinet's snake family: burrow, run under the floor,
    // and rise out of the dirt beside the nearest seat. Underground the snake
    // wears no silhouette — only its dust wake reads — and crosses the board
    // fast; the rise telegraphs with a mound for SNAKE_TELEGRAPH ticks before
    // the snake is lethal. Two hits to drop: a heavier animal than the cameras.
    snake: { hp: 2, speed: 0.5, pts: 175, kind: 'snake' },
    // #13305 gap 1 — the cabinet's tank family: the armoured slow push. The
    // tank never weaves, never stops and never fires — it drives straight at
    // the nearest seat at a crawl (the slowest mover on the board) and grinds
    // along whatever wall it meets. Four hits to bring down: the heaviest
    // animal after the host's own adds. The late rooms wire it in the last
    // stage; the law and its pin land first, as the family's did.
    tank: { hp: 4, speed: 0.22, pts: 250, kind: 'tank' },
    boss: { hp: 30, speed: 0.7, pts: 5000, kind: 'boss', cd: 70 },
}

// ticks of head path between two body segments: the trail is one sample per
// tick, so a segment sits TRAIN_GAP ticks (≈ TRAIN_GAP × speed px) behind the
// one before it — the spacing that reads as a chain, not a clot
export const TRAIN_GAP = 10

// #13305 gap 1 — the snake's burrow clock: SNAKE_SURFACE ticks on the floor
// (a slither toward the nearest seat), then under for up to SNAKE_UNDER_MAX —
// crossing the board at SNAKE_UNDER_SPEED and rising when it is within
// SNAKE_RISE_R of a seat or the clock runs out. The rise is a SNAKE_TELEGRAPH-
// tick mound: the cabinet telegraphs everything, and the ambush is no
// exception — the dirt is the read the player dodges by.
export const SNAKE_SURFACE = 260
export const SNAKE_UNDER_MAX = 300
export const SNAKE_UNDER_SPEED = 0.8
export const SNAKE_RISE_R = 34
export const SNAKE_TELEGRAPH = 48

// THE PRIZE FLOOR — the cabinet's other economy. "Go for the big score!":
// cash, gold and presents lie on the free cells of every floor, and the
// manual's table prices every pick-up at 5010 — a prize outranks a kill by
// an order of magnitude, so the greedy line through the arena is the
// contestant's line. (NES manual: "Prizes - 5010 (each pick-up)".)
export const PRIZE_PTS = 5010
export const PRIZE_MIX = ['cash', 'cash', 'gold', 'present']

// THE MANUAL'S OTHER PICK-UPS (#11680) — the floor's power-ups. The cabinet's
// table priced every pick-up at 5010, and these three carry the show's only
// motion and mercy: FAST FEET (a burst of quick steps), SHIELD (brief
// invulnerability — the manual's only one; #2491's zero mercy governs the
// spawn shields, never the floor) and EXTRA LIFE (the manual's 1UP prize).
// One lies on every board — rarer than the prize three, deterministic per
// (seed, room) like everything else on the board.
export const POWER_PTS = 5010
export const POWER_MIX = ['fast', 'shield', 'life']
export const FAST_FEET_TICKS = 360 // six seconds of quick steps
export const FAST_FEET_MULT = 1.5
export const SHIELD_TICKS = 300 // five seconds of mercy the floor earned

// #13238 scout r2 — the manual's NINJA BLADES: five cutters orbit the seat and
// wipe out what they touch; each blade survives BLADE_HITS cuts and then flies
// off. The ring rides ON TOP of the gun, the manual's own class for power-ups
// ("can be used simultaneously with all weapons") — it never replaces the shot.
export const BLADE_N = 5
export const BLADE_HITS = 3
export const BLADE_R = 13 // orbit radius, px
export const BLADE_CUT_R = 9 // blade-to-enemy cut radius, px
export const BLADE_SPIN = 0.11 // rad per tick

const ROSTERS = [
    ['walkcam', 'walkcam', 'walkcam', 'walkcam', 'runner', 'runner'],
    ['walkcam', 'walkcam', 'runner', 'runner', 'runner', 'turret', 'turret'],
    ['runner', 'runner', 'runner', 'runner', 'turret', 'turret', 'thrower', 'thrower'],
    null, // bonus
    ['walkcam', 'walkcam', 'runner', 'runner', 'runner', 'turret', 'turret', 'thrower', 'heavy'],
    ['runner', 'runner', 'runner', 'runner', 'runner', 'thrower', 'thrower', 'turret', 'heavy', 'heavy'],
    null, // bonus
    ['runner', 'runner', 'runner', 'runner', 'runner', 'runner', 'thrower', 'thrower', 'thrower', 'turret', 'turret', 'heavy', 'heavy'],
    ['boss', 'walkcam', 'walkcam'],
]

// #2032: this label ladder stays byte-identical to the shipped show — every
// combat-room swap tested re-routed the autopilot's label-sensitive
// crate-find (seeds 1/2/3/4 all fell). The two new guns of #2032 live in the
// BONUS rounds instead (see genRoom), where the routes don't fight.
const CRATE_WEAPONS = ['spread', 'laser', 'gun', null, 'gun', 'spread', null, 'laser', 'laser']

// #13305 gap 1 stage 3 — the wiring. The cabinet's later rooms carry the
// orb-train family: room 5 gets one, the last combat board (7) gets two, and
// each snakes in LAST in the spawn queue — the chain arrives as the room
// escalates. The cells are deterministic per (seed, idx) picks from the room's
// own free list that DO NOT touch the LCG stream: #2032's law keeps the
// combat boards' crate/prize/power ladder byte-identical (every swap tested
// re-routed the pilot's label-sensitive crate-find), so the train rides a
// top-band cell — the seat starts low (r 11) — chosen after every loot pick
// and spliced out of the free list only afterwards, when nothing reads it.
// A band too small for the count degrades to the whole free list; a board
// that still cannot seat the trains spawns none (never forces a wall cell).
export const TRAIN_ROOMS = { 5: 1, 7: 2 }

// #13305 gap 1 — the snake wiring: the family enters mid-show, room 2 one
// snake and room 4 one, each rising LAST in the spawn queue on a top-band
// cell like the trains — the same #2032-safe splice (no LCG pick consumed,
// the cell spliced out of the free list only after every loot pick). The
// multiplier differs from the train's so the two families never share a cell
// on a board that carries both (rooms 2/4 carry no train today; the guard is
// for the day a board does).
export const SNAKE_ROOMS = { 2: 1, 4: 1 }

// #13305 gap 1 — the tank wiring: the family enters the late show — room 5
// one tank, the last combat board (7) one — each CLOSING the spawn queue
// after the trains, the armour arriving as the room peaks. The same
// #2032-safe splice as both families before it: runs after every loot pick
// and after the trains' splice, consumes no LCG pick, splices its cell out
// of the free list only now. The multiplier and step differ from the train's
// and the snake's so the three families never share a cell on a board that
// carries more than one (rooms 5/7 carry the trains today).
export const TANK_ROOMS = { 5: 1, 7: 1 }

export const isBonus = (idx) => ROSTERS[idx] === null
export const isBoss = (idx) => idx === TOTAL_ROOMS - 1

// deterministic pick helper (same LCG family as the sim)
export function lcg(s) {
    s.v = (s.v + 0x6d2b79f5) | 0
    let t = s.v
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

const freeCells = (walls, gw = GW) => {
    const blocked = new Set(walls.map(([c, r]) => `${c},${r}`))
    const out = []
    for (let r = 1; r < GH - 1; r++) {
        for (let c = 1; c < gw - 1; c++) {
            if (!blocked.has(`${c},${r}`)) out.push([c, r])
        }
    }
    return out
}

// ---------------------------------------------------------------- rooms ----
export function genRoom(seed, idx) {
    const s = { v: (seed * 2654435761 + idx * 40503 + 12345) | 0 }
    const gw = roomGw(idx)
    let walls = PATTERNS[(seed + idx) % PATTERNS.length].map(([c, r]) => [c, r])
    if (gw > GW) {
        // big boards mirror the pattern across the wider arena: the corridors
        // run longer, the studio reads bigger than the screen (#1973)
        const seen = new Set(walls.map(([c, r]) => `${c},${r}`))
        for (const [c, r] of PATTERNS[(seed + idx) % PATTERNS.length]) {
            const mc = gw - 1 - c
            const k = `${mc},${r}`
            if (!seen.has(k)) { seen.add(k); walls.push([mc, r]) }
        }
        walls.sort((a, b) => a[1] - b[1] || a[0] - b[0])
    }
    const free = freeCells(walls, gw)
    const pick = () => free.splice(Math.floor(lcg(s) * free.length), 1)[0]

    const room = {
        idx,
        gw,
        walls,
        bonus: isBonus(idx),
        boss: isBoss(idx),
        spawnAt: 60,
        spawns: [],
        crates: [],
        energyCells: 0,
        prizes: [],
        powers: [],
        civilians: idx === 3 ? 8 : 7,
        bonusTime: 600,
    }

    if (room.bonus) {
        // #2032: the specials hide in the BONUS rounds — the originals handed
        // power-ups out between the killing floors, and the combat-room trials
        // proved why: a special crate on a contested board gets broken by
        // stray fire and the drop equips under any route that walks the lane
        // (seed 4 once took the flamer to THE ANNOUNCER mid-fan). The bonus
        // boards are the honest home: loot
        // you go and get, room-specific, deterministic pick on a free cell.
        const [bc, br] = pick()
        room.crates.push({ c: bc, r: br, weapon: idx === 3 ? 'homing' : 'flame' })
        // #13238 scout r2: the manual's ninja blades share the bonus boards'
        // honest home with the specials — loot you go and get (#2032's law).
        const [xc, xr] = pick()
        room.crates.push({ c: xc, r: xr, weapon: 'blades' })
        // the bonus boards are the show's loot floors: five prizes among the
        // civilians — the greed test under the clock.
        for (let s = 0; s < 5; s++) {
            const [pc, pr] = pick()
            room.prizes.push({ c: pc, r: pr, v: PRIZE_MIX[(seed + idx + s) % PRIZE_MIX.length] })
        }
        // and the floor's one power-up among the loot (#11680)
        const [wc, wr] = pick()
        room.powers.push({ c: wc, r: wr, v: POWER_MIX[(seed + idx) % POWER_MIX.length] })
        return room
    }

    for (const kind of ROSTERS[idx]) {
        // #2024: the host opens centre-stage — the top middle cell of the
        // finale's board, mirrored pattern rows never wall it. Deterministic
        // drama: the camera sits mid-board at entry, so THE ANNOUNCER is
        // fully framed the tick the ROOM banner fades.
        const [c, r] = kind === 'boss' ? [Math.floor(gw / 2), 2] : pick()
        room.spawns.push({ kind, c, r })
    }
    const cw = CRATE_WEAPONS[idx]
    if (cw) {
        const [c, r] = pick()
        room.crates.push({ c, r, weapon: cw })
        if (idx === 4 || idx === 7) {
            const [c2, r2] = pick()
            room.crates.push({ c: c2, r: r2, weapon: 'spread' })
        }
    }
    if (idx === 2 || idx === 5 || idx === 7) room.energyCells = 1
    // the prize floor: three lies on free cells of every combat board —
    // deterministic per seed, like everything else on the board.
    for (let s = 0; s < 3; s++) {
        const [pc, pr] = pick()
        room.prizes.push({ c: pc, r: pr, v: PRIZE_MIX[(seed + idx + s) % PRIZE_MIX.length] })
    }
    // the floor's one power-up (#11680): quick steps, the dome, or the heart —
    // one per board, rarer than the prizes, deterministic per (seed, room).
    const [wc, wr] = pick()
    room.powers.push({ c: wc, r: wr, v: POWER_MIX[(seed + idx) % POWER_MIX.length] })

    // #13305 gap 1 stage 3 — the train wiring (TRAIN_ROOMS above). Runs AFTER
    // every loot pick so the LCG stream and the crate/prize/power cells stay
    // byte-identical to the shipped show (#2032's law); the chosen cells are
    // spliced out of the free list only now, when nothing else reads it.
    const nTrains = TRAIN_ROOMS[idx] || 0
    if (nTrains) {
        const band = free.filter(([, r]) => r < 6)
        const pool = band.length >= nTrains ? band : free
        if (pool.length >= nTrains) {
            const step = Math.max(1, Math.floor(pool.length / (nTrains + 1)))
            const base = (seed * 31 + idx * 17) % pool.length
            for (let t = 0; t < nTrains; t++) {
                const [c, r] = pool.splice((base + t * step) % pool.length, 1)[0]
                room.spawns.push({ kind: 'train', c, r })
            }
        }
    }

    // #13305 gap 1 — the snake wiring (SNAKE_ROOMS above). Same law as the
    // train: runs AFTER every loot pick, consumes no LCG pick, splices its
    // cell out of the free list only now — the loot ladder stays byte-
    // identical to the shipped show. The multiplier differs from the train's
    // so the families never collide on a shared board.
    const nSnakes = SNAKE_ROOMS[idx] || 0
    if (nSnakes) {
        const band = free.filter(([, r]) => r < 6)
        const pool = band.length >= nSnakes ? band : free
        if (pool.length >= nSnakes) {
            const base = (seed * 37 + idx * 23) % pool.length
            for (let t = 0; t < nSnakes; t++) {
                const [c, r] = pool.splice((base + t) % pool.length, 1)[0]
                room.spawns.push({ kind: 'snake', c, r })
            }
        }
    }

    // #13305 gap 1 — the tank wiring (TANK_ROOMS above). Same law as the
    // train and the snake: runs AFTER every loot pick and after the other
    // families' splices, consumes no LCG pick, splices its cell out of the
    // free list only now — the loot ladder stays byte-identical to the
    // shipped show. The multiplier and the step differ from both, so the
    // families never share a cell on the boards that carry them.
    const nTanks = TANK_ROOMS[idx] || 0
    if (nTanks) {
        const band = free.filter(([, r]) => r < 6)
        const pool = band.length >= nTanks ? band : free
        if (pool.length >= nTanks) {
            const base = (seed * 41 + idx * 29) % pool.length
            for (let t = 0; t < nTanks; t++) {
                const [c, r] = pool.splice((base + t * 2) % pool.length, 1)[0]
                room.spawns.push({ kind: 'tank', c, r })
            }
        }
    }
    return room
}

// player start cell: lower middle of the ARENA (a wide room's middle is the
// 12th column; the standard board keeps START byte-identical)
export const START = { c: 8, r: 11 }
export const startColOf = (gw) => (gw > GW ? Math.floor(gw / 2) : START.c)
