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
//      (same convention as P and E) and patrols from there — steel only. A
//      row may carry several G — a relay post, each with its own patrol and
//      its own etiquette (#8211)
//   J  the vizier's post (stage 5 slice 1 of #7243): Jaffar stands on the
//      floor below it (same convention as P and E) and is the court's boss —
//      six hearts, the rebuild's faster draw. The court's door answers only
//      his fall (the lair's barred-door law grown into a boss gate): one J
//      per court, in the door's room, and his court's walk row is flat BY
//      LAW (the lair's law — the floor is whole, the fight is the lesson)
//   S  the shadow's seep-in (stage 4 slice 2 of #7243): the shadow stands on
//      the floor below it (same convention as P and E) and re-enacts the
//      prince's moves SHADOW_DELAY ticks late. A court with an S is the LAIR:
//      its walk row is flat BY LAW (parse enforces — the shadow can neither
//      jump nor climb, so its court must be walkable by re-enactment), and
//      its door answers only the merge (the court carries `merge: true`)
//   r  red flask (stage 3 slice 1 of #7243): drink to restore one heart,
//      capped at maxHP — the 1989 rebuild's teaching item
//   +  large red flask: +1 to maxHP AND one heart restored — the reward item
//   b  blue poison flask: one heart lost; at zero, death by poison. It sits
//      where a walker drinks it — the brain measures its own hop over it
//      (EX's jump carries ~3.9 tiles, so the 1989 hop window does not fit)
//   u  upside-down flask (stage 6 of #8201): the rebuild's flipDur — the whole
//      court turns over for FLIP_TICKS ticks while the HUD stays upright. The
//      rebuild's L1 stands its 'u' on the same ground-floor row as the green
//      guard; EX's Guard Post carries the pairing — the POST guard's duel
//      (east of the u, #8211) happens with the world turned over, and the
//      floor stays whole by that court's law, so the turn never punishes
//      the footing. The gate pair's duel (#8211) is the upright one
//   m  magic mirror (stage 3 slice 3 of #7243): the 1989 rebuild's mirror —
//      walk into the glass and it carries you to its twin 'M'. The mirror's
//      tile is NOT solid (the rebuild's MIRROR is not in SOLIDISH — the
//      prince walks THROUGH it); the glass fires once per court
//   M  the mirror's far side: the pair's destination, standing on the floor
//      below it (same convention as P and E)
//   h  the princess's mouse (stage 4 slice 3 of #7243): the rebuild's mouse —
//      it runs its room's walk row at MOUSE_SPEED, never jumps, reverses at
//      the room's edges, and holds the raise button when it reaches it. Its
//      room's walk row is flat BY LAW (the lair's law, per-room: the mouse can
//      neither jump nor climb), and the button it holds must sit in its own
//      room — a button elsewhere is a court the mouse can never open
//   k  the raise button (stage 4 slice 3): the rebuild's RAISE — while the
//      prince stands on it or the mouse holds it, the court's gate climbs
//      GATE_RISE a tick toward 1; released, it falls GATE_FALL a tick (the
//      rebuild's slow retreat — the door stays up long enough to race). The
//      court's door answers only a gate at GATE_OPEN or more (the lair's
//      barred-door law, ported)
//   x  chomper jaws (stage 4 slice 3): the rebuild's scheduled blade — the
//      jaws snap shut on the (CHOMP_PERIOD, CHOMP_WAIT, CHOMP_DROP,
//      CHOMP_REST) cycle, phase (c % 3) * 22 (the rebuild's, verbatim), and
//      standing on the cell while the jaws are down (chompDown) is death.
//      Cross on the up window; the warn whine leads the snap by CHOMP_WARN_LEAD
//   =  trapdoor plank (stage 4 slice 4 of #7243): a loose floor cell — SOLID
//      (value 3, a plank you walk) but only on the FLOOR ROW (parse enforces:
//      a trapdoor in a wall or a ledge is nonsense). The prince's weight on an
//      unopened plank starts TRAP_WARN ticks of wobble and one trapWarn event;
//      then the plank gives way (trapDrop) and the cell is a hole in the floor
//      row — under the void rule a bottomless shaft. It bears the prince's
//      weight only: step off during the warn and the wobble resets, the plank
//      holds. A prince who keeps walking crosses the field safely — every
//      plank he steps off holds; one who stands still on a warning plank
//      falls when it opens under him (the warn is his chance to move off).
//   d  the drop-button (stage 4 slice 4): the rebuild's DROP — while the mouse
//      (or the prince) holds it the gate climbs GATE_RISE a tick like 'k', but
//      the moment it is released the gate does NOT retreat: it SLAMS shut
//      (gateOpen → 0, a gateSlam event). The slam is the law that makes a
//      holder that never leaves necessary — a drop-button court's mouse holds
//      it for the rest of the court, as the princess's mouse holds 'k'.
//
// Depth (stage 2a of #7243): below the bottom row is the VOID, not bedrock —
// a hole punched in the floor row is a bottomless shaft (the 1989 rebuild
// keeps "two pit rows below the ground floor so a drop is really lethal";
// EX's grid is one floor thick, so the shaft IS the hole). Level 1's two-wide
// gap in its floor row was a staged drop under bedrock; it is now a real pit.
//
// The flasks' brothers: 'u' (upside-down) landed with stage 6 of #8201 — the
// cut comments used to call it and 'f' "fire aura" and "water reverse" needing
// water; the rebuild's legend says they are slow-fall and upside-down, and
// neither touches water. 'f' slow-fall stays an honest cut for its true
// reason: EX's grid is one floor thick, the tallest reachable fall is a
// two-floor bleed (never the counted death), so there is no killing drop for
// levitation to soften — and its levG gravity would un-price the brain's
// measured hops. Its home comes with the full level set's verticality. The
// courts grew with the stages — the spike walk and the broken span
// arrived in stage 4 slice 1, the shadow's lair in stage 4 slice 2, the
// princess's mouse and the chomper's walk in stage 4 slice 3, the guards'
// gallery and the no-escape court in stage 4 slice 4, and the throne room
// with the vizier in stage 5 slice 1 — twelve courts now, the hour's full
// run.
//
// Rooms (stage 3 slice 2 of #7243): every court is two rooms of ROOM_W
// columns, joined at the centre column — the doorway. The walk row stays
// open at the doorway and the floor row stays solid (parse enforces both,
// loudly, like every other law here); crossing the doorway flips the camera
// with a slab slam (the 1989 rebuild's room chain). Each court's holes,
// spikes, ledges and flasks are laid out so the brain's own route carries it
// through the doorway to the exit, which stands in the last room.

export const ROOM_W = 20

const RAW = [
    {
        name: 'THE NIGHT COURT',
        rows: [
            '........................................',
            '.....B..............B...................',
            '........................................',
            '........................................',
            '.....................T..................',
            '..........T.............................',
            '........................................',
            '...........#....##......................',  // row 7: the thin lip (#8387) — one tile, open air under it
            '.P...r..........###.........##~~~+....E.',  // row 8: the pool (#8396) — cols 30-32 water over the solid floor row; the step's fall and the leap both land soft
            '#############..########..###############',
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
            '........................................',
            '....B...............B...................',
            '........................................',
            '..............T.........................',
            '........................................',
            '.......................T................',
            '........................................',
            '........................................',
            '.P...##.......^^.+......^^....r...##..E.',
            '##########..############################',
        ],
    },
    {
        // stage 2b of #7243: the third court — the guard post. A real post,
        // a relay of three (#8211): the gallery pair (duelist + escort) stands
        // penned west of the low ledge, and the lone post guard holds the far
        // side east of the u flask. The prince answers each with steel (strike
        // on X/B, block on Up) — the iconic wall, now with a second and third
        // voice. The low ledge breaks the walk so the duels are not a straight
        // line, but the floor is whole — the fight, not the footing, is the
        // lesson here. Stage 6 of #8201 stands the rebuild's upside-down flask
        // three columns before the post guard — the rebuild's L1 puts its 'u'
        // on the same ground-floor row as the green guard, and the court's
        // whole floor means the turned-over world never punishes the footing:
        // the POST guard's duel happens with the sky under it. The gate pair's
        // duel, west of the ledge, is the upright one — the court's first
        // steel.
        name: 'THE GUARD POST',
        rows: [
            '........................................',
            '.....B...............B..................',
            '..........................T.............',
            '........................................',
            '........................................',
            '..........T.............................',
            '........................................',
            '........................................',
            '.P..G....G##....b..........u..G.......E.',
            '########################################',
        ],
    },
    {
        // stage 3 slice 3 of #7243: the fourth court — the Hall of Glass. A
        // barred corridor only the glass can cross: a full-height pillar
        // seals room 0 two columns before the doorway, so the exit in room 1
        // is unreachable on foot. The mirror on the walk row is the only
        // crossing — the 1989 rebuild's fourth-level concept ("a barred
        // corridor only the glass can cross"), in EX's own masonry. The floor
        // is whole: the seal is the pillar, not a pit.
        name: 'THE HALL OF GLASS',
        rows: [
            '..................#.....................',
            '......B...........#.........B...........',
            '..................#.....................',
            '..................#.....................',
            '...........T......#.....................',
            '..................#.............T.......',
            '..................#.....................',
            '..................#.....................',
            '.P.............m..#......M..........E...',
            '########################################',
        ],
    },
    {
        // stage 4 slice 1 of #7243: the fifth court — the spike walk. A pure
        // traversal gauntlet with no guard: the lesson is footing, not steel.
        // Two spike runs to leap, two ledges to climb, two holes punched in
        // the floor row (under the void rule, bottomless shafts), and one red
        // flask mid-route as the 1989 rebuild's teaching item. The doorway at
        // column 20 stays open and floored; the exit stands in the last room.
        name: 'THE SPIKE WALK',
        rows: [
            '........................................',
            '....B.................B.................',
            '........................................',
            '........................................',
            '................T.......................',
            '..............................T.........',
            '........................................',
            '........................................',
            '.P...##....^^......r....##...^^.......E.',
            '################..###############..#####',
        ],
    },
    {
        // stage 4 slice 1 of #7243: the sixth court — the broken span. The
        // mirror-as-bridge: a seven-tile chasm (wider than EX's ~3.9-tile
        // held hop) splits the walk row, so the far side is unreachable on
        // foot — the 'm'/'M' pair is the only crossing, the rebuild's mirror
        // concept turned into a bridge. The brink columns (23 and 31) stay
        // floored; the chasm itself is open air over the void.
        name: 'THE BROKEN SPAN',
        rows: [
            '........................................',
            '......B.................B...............',
            '........................................',
            '........................................',
            '............T...........................',
            '................................T.......',
            '........................................',
            '........................................',
            '.P........##...........m.......M......E.',
            '########################.......#########',
        ],
    },
    {
        // stage 4 slice 2 of #7243: the seventh court — the shadow's lair.
        // Three rooms of flat masonry: the shadow re-enacts the prince's
        // moves and can neither jump nor climb, so the lair's walk row is
        // flat BY LAW (parse enforces it: no spikes, no holes, no ledges on
        // the path — a shaft would kill the shadow mid-story). 'S' at column
        // 1 seeps the silhouette into the court mouth, four tiles behind the
        // prince; the red flask mid-room-1 is the phantom drink (the shadow
        // drinks even what you have already); the exit stands in room 2, and
        // the lair's door answers only the merged prince (`merge: true`).
        name: "THE SHADOW'S LAIR",
        merge: true,
        rows: [
            '............................................................',
            '......B...................B...................B.....',
            '............................................................',
            '............................................................',
            '..........T...................T...................T.........',
            '............................................................',
            '............................................................',
            '............................................................',
            '.S...P........................r.........................E...',
            '############################################################',
        ],
    },
    {
        // stage 4 slice 3 of #7243: the eighth court — the princess's mouse.
        // The rebuild's L8 concept in EX's masonry: the mouse runs ahead of the
        // prince and holds the raise button, and the court's door answers only
        // a gate at GATE_OPEN — the lair's barred-door law with a holder
        // instead of a merge. The mouse's room (room 0) is flat BY LAW: the
        // mouse can neither jump nor climb, so no spike, ledge or shaft may
        // sit on its walk row; the button stands in the mouse's own room (the
        // mouse reverses at its room's edges — a button elsewhere is a court
        // it can never open). Room 1 carries the court's footing lesson — a
        // ledge to climb, a spike run to leap, a red flask as the reward.
        name: "THE PRINCESS'S MOUSE",
        rows: [
            '........................................',
            '....B.................B.................',
            '........................................',
            '........................................',
            '................T.......................',
            '..............................T.........',
            '........................................',
            '........................................',
            '.P..h..k..............##....^^....r...E.',
            '########################################',
        ],
    },
    {
        // stage 4 slice 3 of #7243: the ninth court — the chomper's walk. The
        // rebuild's scheduled blade: three jaw cells on the walk row, each on
        // the (CHOMP_PERIOD, CHOMP_WAIT, CHOMP_DROP, CHOMP_REST) cycle with the
        // rebuild's phase (c % 3) * 22 — staggered, so the court has a rhythm
        // of its own. The jaws are not solid (the prince walks the cell; the
        // timing is the whole lesson): stand on it while the jaws are down
        // (chompDown) and the court slices you; cross on the up window. The
        // floor row stays whole — this court's lesson is the timing, not the
        // fall — and the red flask past the last jaw is the reward.
        name: "THE CHOMPER'S WALK",
        rows: [
            '........................................',
            '....B.................B.................',
            '........................................',
            '........................................',
            '................T.......................',
            '..............................T.........',
            '........................................',
            '........................................',
            '.P.......x...x............x.......r...E.',
            '########################################',
        ],
    },
    {
        // stage 4 slice 4 of #7243: the tenth court — the guards' gallery.
        // Two guards on posts (cols 10, 15) and the 1989 etiquette: the
        // closest engaged guard takes the field, the other escorts — it walks
        // to a standoff past the duelist's reach and waits its turn, never
        // winding, until the duelist falls and it is promoted. The floor is
        // whole: the fight, not the footing, is the lesson — and now there
        // are two of them, one at a time.
        name: "THE GUARDS' GALLERY",
        rows: [
            '........................................',
            '....B...............B...................',
            '........................................',
            '........................................',
            '................T.......................',
            '..............................T.........',
            '........................................',
            '........................................',
            '.P........G....G................##.r..E.',
            '########################################',
        ],
    },
    {
        // stage 4 slice 4 of #7243: the eleventh court — the no-escape court.
        // The trapdoor field (cols 9-18: two-cell plank fields with stone
        // refuges at 11-12, 15-16 and 19 between): the prince's weight starts
        // the warn, the walk resets it — keep walking and the field holds;
        // stand still on a warning plank and it opens under you (a hole in
        // the floor row is a bottomless shaft). The mouse (room 0) holds the
        // drop-button forever — the gate SLAMS the moment any hold leaves it,
        // so only a holder that never leaves works — and the twin jaws (cols
        // 26/30, phases 44/0) bite the walk between the field and the door.
        name: 'THE NO-ESCAPE COURT',
        rows: [
            '........................................',
            '....B...............B...................',
            '........................................',
            '........................................',
            '................T.......................',
            '..............................T.........',
            '........................................',
            '........................................',
            '.P..h..d..................x...x...r...E.',
            '#########==##==##==#####################',
        ],
    },
    {
        // stage 5 slice 1 of #7243: the twelfth court — the vizier's throne
        // room. The floor is whole and the fight is the lesson: no pits, no
        // spikes, no ledges (the boss court's flat-floor law, parse-enforced).
        // The red flask stands before the doorway — the rebuild's teaching
        // item and the court's slack: the champion's route wins even at one
        // heart, so the flask is a safety net, never a requirement. The
        // vizier's post sits in the door's room, between the prince and the
        // exit; the door answers only his fall.
        name: 'THE THRONE ROOM',
        rows: [
            '........................................',
            '.....B..............B...................',
            '........................................',
            '........................................',
            '.....................T..................',
            '........................................',
            '..........T.................T...........',
            '........................................',
            '.P...r................J...............E.',
            '########################################',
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
    const pots = []
    const mirrors = []
    const mirrorEnds = []
    const chomps = []
    const traps = []
    let start = { c: 1, r: H - 2 }
    let exit = { c: W - 2, r: H - 2 }
    let shadowStart = null
    let mouseStart = null
    let button = null
    let dropButton = null
    let bossPost = null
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
            else if (ch === 'J') {
                // stage 5 slice 1: the vizier's post — one Jaffar per court,
                // the court's boss (the door answers only his fall)
                if (bossPost) {
                    throw new Error(`level ${def.name}: two viziers — the throne room has one Jaffar`)
                }
                bossPost = { c, r }
                guards.push({ c, r, boss: true, type: 'jaffar' })
            }
            else if (ch === 'S') shadowStart = { c, r }
            else if (ch === 'h') mouseStart = { c, r }
            else if (ch === 'k') button = { c, r, kind: 'k' }
            else if (ch === 'd') dropButton = { c, r, kind: 'd' }
            else if (ch === '=') { solid[i] = 3; traps.push({ c, r }) } // a plank: solid until the prince's weight opens it
            else if (ch === '~') solid[i] = 4 // #8396: water — never solid; the pool catches what the bedrock counts
            else if (ch === 'x') chomps.push({ c, r, phase: (c % 3) * 22, room: Math.floor(c / ROOM_W) })
            else if (ch === 'r' || ch === '+' || ch === 'b' || ch === 'u') pots.push({ c, r, type: ch })
            else if (ch === 'm') mirrors.push({ c, r, to: null })
            else if (ch === 'M') mirrorEnds.push({ c, r })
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
    // the shadow seeps in where the prince does — on the floor below (stage 4 slice 2)
    if (shadowStart && (shadowStart.r + 1 >= H || solid[(shadowStart.r + 1) * W + shadowStart.c] !== 1)) {
        throw new Error(`level ${def.name}: shadow has no floor under it`)
    }
    // a flask sits on the walkable row — on the floor below it, like P/E/G
    // (stage 3 slice 1: the 1989 rebuild's potions stand where the prince walks)
    for (const pot of pots) {
        if (pot.r + 1 >= H || solid[(pot.r + 1) * W + pot.c] !== 1) {
            throw new Error(`level ${def.name}: flask has no floor under it`)
        }
    }
    // #8396 — the pool's law, the #8387 thin-lip law's shape: water is a real
    // surface only where the pool bottom stands under it. A water cell with no
    // bedrock directly below is water over the void — the fall law's third
    // honest landing would catch nothing. Refused loudly, as ever.
    for (let i = 0; i < solid.length; i++) {
        if (solid[i] !== 4) continue
        if (Math.floor(i / W) + 1 >= H || solid[i + W] !== 1) {
            throw new Error(`level ${def.name}: water at column ${i % W} row ${Math.floor(i / W)} has no pool bottom — bedrock must stand under it`)
        }
    }
    // stage 3 slice 3: the mirror pair. 'm' is the glass the prince walks
    // into, 'M' its far side — the rebuild's mirror glyph pair. The glass is
    // not solid (the prince walks THROUGH its tile), but both glyphs stand on
    // the floor below, like P/E/G; the pair matches by row-major glyph order
    // (first m ↔ first M) and the counts must match. Fail loudly, as ever.
    if (mirrors.length !== mirrorEnds.length) {
        throw new Error(`level ${def.name}: ${mirrors.length} mirror(s) but ${mirrorEnds.length} far side(s)`)
    }
    for (let i = 0; i < mirrors.length; i++) {
        const m = mirrors[i]
        const to = mirrorEnds[i]
        if (m.r + 1 >= H || solid[(m.r + 1) * W + m.c] !== 1) {
            throw new Error(`level ${def.name}: mirror has no floor under it`)
        }
        if (to.r + 1 >= H || solid[(to.r + 1) * W + to.c] !== 1) {
            throw new Error(`level ${def.name}: mirror far side has no floor under it`)
        }
        m.to = { c: to.c, r: to.r }
    }
    // stage 3 slice 2: the room-flip chain. The grid is nRooms rooms of
    // ROOM_W columns; the centre column between two rooms is the doorway —
    // open on the walk row, floored below (the prince walks through; the
    // camera slams). Fail loudly at module load, like every other law here.
    if (W % ROOM_W !== 0) {
        throw new Error(`level ${def.name}: width ${W} not a multiple of ROOM_W`)
    }
    const nRooms = W / ROOM_W
    for (let b = 1; b < nRooms; b++) {
        const col = b * ROOM_W
        if ((rows[H - 2][col] || '.') !== '.') {
            throw new Error(`level ${def.name}: doorway at column ${col} is blocked on the walk row`)
        }
        if (solid[(H - 1) * W + col] !== 1) {
            throw new Error(`level ${def.name}: doorway at column ${col} has no floor under it`)
        }
    }
    // stage 4 slice 2: the shadow's lair. The shadow re-enacts the prince's
    // moves and can neither jump nor climb — so the lair's path must be
    // walkable by re-enactment: the walk row (H-2) carries no spikes and no
    // stone (no ledges to catch), and the floor row (H-1) is whole (no
    // bottomless shafts — a shaft is the shadow's death, and a shadow dead
    // mid-story breaks the lair's ending). Fail loudly, as ever.
    if (shadowStart) {
        const walk = rows[H - 2] || ''
        for (let c = 0; c < W; c++) {
            const ch = walk[c] || '.'
            if (ch === '^' || ch === '#') {
                throw new Error(`level ${def.name}: the lair's walk row must be flat — '${ch}' at column ${c}`)
            }
        }
        for (let c = 0; c < W; c++) {
            if (solid[(H - 1) * W + c] !== 1) {
                throw new Error(`level ${def.name}: the lair's floor row must be whole — hole at column ${c}`)
            }
        }
    }
    // stage 5 slice 1: the vizier's court. The door answers only his fall, so
    // he stands in the door's room — between the prince and the exit, the
    // rebuild's lair shape — and his court is flat BY LAW (the lair's law:
    // the floor is whole, the fight is the lesson — no spike or stone on the
    // walk row, no shaft in the floor row). Fail loudly, as ever.
    if (bossPost) {
        if (Math.floor(bossPost.c / ROOM_W) !== Math.floor(exit.c / ROOM_W)) {
            throw new Error(`level ${def.name}: the vizier's post is not in the door's room`)
        }
        const walk = rows[H - 2] || ''
        for (let c = 0; c < W; c++) {
            const ch = walk[c] || '.'
            if (ch === '^' || ch === '#') {
                throw new Error(`level ${def.name}: the vizier's walk row must be flat — '${ch}' at column ${c}`)
            }
        }
        for (let c = 0; c < W; c++) {
            if (solid[(H - 1) * W + c] !== 1) {
                throw new Error(`level ${def.name}: the vizier's floor row must be whole — hole at column ${c}`)
            }
        }
    }
    // stage 4 slice 3: the raise button, the princess's mouse and the chomper
    // jaws. The button stands on the floor below it, like P/E/G. The mouse
    // exists to hold a button — one without a button holds nothing (throw);
    // the button it holds must sit in the mouse's OWN room (the mouse reverses
    // at its room's edges — a button elsewhere is a court it can never open);
    // and the mouse's room walk row is flat BY LAW (the lair's law, per-room:
    // the mouse can neither jump nor climb, so no spike or stone may sit on
    // its path). A chomper cell is not solid — the prince walks it — but it
    // stands on the floor below it, like every feature glyph here. Fail loudly.
    // Stage 4 slice 4 widens the mouse's law to either button: it holds the
    // 'k' or the 'd' that sits in its room (a drop-button court's mouse holds
    // 'd' forever — the slam law makes a holder that never leaves necessary).
    if (button && (button.r + 1 >= H || solid[(button.r + 1) * W + button.c] !== 1)) {
        throw new Error(`level ${def.name}: raise button has no floor under it`)
    }
    if (dropButton && (dropButton.r + 1 >= H || solid[(dropButton.r + 1) * W + dropButton.c] !== 1)) {
        throw new Error(`level ${def.name}: drop-button has no floor under it`)
    }
    if (mouseStart) {
        if (!button && !dropButton) {
            throw new Error(`level ${def.name}: the mouse has no button to hold`)
        }
        const mr = Math.floor(mouseStart.c / ROOM_W)
        const inRoom = (b) => !!b && Math.floor(b.c / ROOM_W) === mr
        if (!inRoom(button) && !inRoom(dropButton)) {
            throw new Error(`level ${def.name}: the mouse's button is in another room — the mouse reverses at its room's edges`)
        }
        const walk = rows[H - 2] || ''
        for (let c = mr * ROOM_W; c < (mr + 1) * ROOM_W; c++) {
            const ch = walk[c] || '.'
            if (ch === '^' || ch === '#') {
                throw new Error(`level ${def.name}: the mouse's room walk row must be flat — '${ch}' at column ${c}`)
            }
        }
    }
    for (const ch of chomps) {
        if (ch.r + 1 >= H || solid[(ch.r + 1) * W + ch.c] !== 1) {
            throw new Error(`level ${def.name}: chomper has no floor under it`)
        }
    }
    // stage 4 slice 4: the trapdoor. A plank is a loose FLOOR cell — value 3,
    // neither stone (1) nor spike (2) — and the FLOOR ROW is its only home (a
    // trapdoor in a wall or a ledge is nonsense; throw). The value keeps the
    // other laws honest without new code: the doorway law and the lair's
    // whole-floor law demand value 1, so a trapdoor at a doorway column or in
    // the lair throws there, as ever; and the start/exit/guard/flask floor
    // checks demand 1, so no feature may stand on a plank.
    for (const t of traps) {
        if (t.r !== H - 1) {
            throw new Error(`level ${def.name}: trapdoor at column ${t.c} is not on the floor row`)
        }
    }
    return { name: def.name, W, H, solid, torches, banners, guards, pots, mirrors, start, exit, shadowStart, merge: !!def.merge, nRooms, button, dropButton, mouseStart, chomps, traps, boss: !!bossPost }
}

export const LEVELS = RAW.map(parse)