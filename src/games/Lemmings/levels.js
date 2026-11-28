// LEMMINGS-LITE — level construction. Levels are CARVED out of solid rock in
// code (the IronKeep lesson), not typed as ASCII and hoped leak-free: every
// builder starts from solid dirt and steel and opens the world with named
// ops. `scripts/lemcheck.mjs` proves each level with the real solver, and
// proves each skill is LOAD-BEARING: solve the level with that skill's supply
// set to zero, and the solver must lose. A puzzle whose skill you can take
// away is not a puzzle, it is a walk.
//
// Coordinates: cell (col, row), row 0 at top. A lemming standing on a surface
// has feet y = the surface row; its chest is the cell above (see sim.js).

import { W, H, AIR, DIRT, STEEL, WATER } from './sim.js'

class Carve {
    constructor(fill = DIRT) { this.g = new Uint8Array(W * H).fill(fill) }
    set(x, y, t) { if (x >= 0 && x < W && y >= 0 && y < H) this.g[y * W + x] = t; return this }
    rect(x0, y0, x1, y1, t) {
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) this.set(x, y, t)
        return this
    }
    // open sky above a floor line y=f(x): rows above become AIR
    sky(f = () => 23) {
        for (let x = 0; x < W; x++) for (let y = 0; y < f(x); y++) this.set(x, y, AIR)
        return this
    }
    column(x, y0, y1, t) { return this.rect(x, y0, x, y1, t) }
    floor(row = 23, t = STEEL) { return this.rect(0, row, W - 1, H - 1, t) }
}

export const LEVELS = [
    {
        name: 'THE SPIRE', time: 120,
        spawn: { x: 4.5, y: 23 }, exit: { x: 42, y: 22 },
        spawnCount: 9, spawnEvery: 44, need: 4,
        // SLACK RULE (lemcheck): the winning script must leave one supply to
        // spare. Shipped originally with climb:4 = need exactly 4 — winnable
        // by the perfect solver, and Jon watched one climber die and a
        // "winnable" level become mathematically lost. A tutorial must be
        // losable-ly winnable: six climbers, four needed, two to burn.
        // #3864 one blocker, the original's answer at a pond edge: the spawn
        // lane bounces off the spire back toward the west water, and holding
        // the bounce short of the drown is a tool the player now has. The
        // block is one-shot like the original — climb over your own blocker
        // and the line opens (see sim wakeCheck). Unused supply still scores.
        // defaultSkill: the tutorial arm stays CLIMB even though BLOCKER now
        // outscores it in SKILLS order (see sim defaultSkill).
        defaultSkill: 'climb',
        skills: { block: 1, bomb: 0, climb: 6, dig: 0, float: 2, build: 12 },
        proves: ['climb'],
        // #3879 WIND VENT: a ground grate east of the spire's foot blows the
        // descent east — floaters caught low on the stair ride the gust onto
        // the exit plinth (assist), and the ones carried past the door meet
        // the bay (tax). Since #3930 walkers feel it too: the tailwind drags
        // the plank-road crowd toward the door (bodies cross the door cell at
        // ~6 c/s but the exit test runs every tick — nobody can be blown past
        // it), and pins the floor lane against the plinth wall. The solver
        // never floats, and this stream only ever pushes toward the exit.
        vents: [{ x: 39, y: 23, dir: 1, reach: 8 }],
        build() {
            const c = new Carve()
            c.sky(); c.floor(24)
            // the spire: sheer dirt face on the west (a climber's ladder and
            // nothing else — climb 0 supplies, and the walkers just pace),
            // a stepped descent on the east so survivors get down alive.
            // #3849: with maxFall at the original's 3 the stair must not end
            // 6 tiles above the ground floor — walked off, that last step was
            // a splat the old forgiving value hid. Stepped all the way down:
            // the original's descents are always stepped.
            for (let x = 18; x <= 22; x++) c.column(x, 6 + Math.abs(x - 19), 23, DIRT)
            for (let x = 23; x <= 38; x++) c.column(x, x - 15, 23, DIRT)
            // #3908 the shoulder: since descents became walked (step-down), an
            // all-one-row face has no air left anywhere and #3853's parachute
            // lost its stage. Carve ONE cell: col 24's top step drops two rows
            // for a single tick of the road — every eastbound body takes a real
            // ~0.2 s fall and lands on the same surface row the stair resumes
            // at (col 25 is still k10), so arrivals along the single-file
            // descent shift alike and the plinth choreography rides untouched.
            // The span proves itself here too: the lower shelf is in reach, so
            // a carrying builder lays a plank ACROSS the shoulder and the crowd
            // walks the lean — wood over air, exactly the original's board.
            // (A west hummock and a cut pit were tried and reverted: they wall
            // the bounce lane off the pond — the tutorial's pinned teeth.)
            c.set(24, 9, AIR)
            // exit plinth
            c.rect(40, 23, 44, 23, DIRT)
            // #3828 the pond: the original's first level had one, and the
            // drown rule is its most famous hazard. At the spire's west foot
            // it converts the tutorial's old free-for-all — bounced, unclimbed
            // walkers pacing west forever — into a drain: dawdle and the
            // stragglers walk into the water instead of pacing for free.
            // The spawn→spire route (cols 4+ ground) never touches it.
            for (let x = 0; x <= 3; x++) c.rect(x, 23, x, 24, WATER)
            // #3859 the bay: the original's boards had ponds EVERYWHERE, and
            // a level with one pond still lets half the crowd pace dry land.
            // East of the exit plinth the ground is walk-over-then-drown dead
            // space — overshoot the door at col 42 without exiting (a bump,
            // a mis-click, a floater carried past) and the bay takes you.
            for (let x = 45; x <= 47; x++) c.rect(x, 23, x, 24, WATER)
            return c.g
        },
    },
    {
        name: 'THE MASSIF', time: 170,
        spawn: { x: 3.5, y: 23 }, exit: { x: 43, y: 21 },
        spawnCount: 10, spawnEvery: 55, need: 5,
        // #3859: the west-foot pond taxes the bounce lane, and holding the
        // crowd short of the rim is now real work — the solver spends a
        // blocker there in its winning script, so the level ships two
        // blockers (one to burn): slack rule, not decoration.
        // #3866 BUILDER becomes load-bearing: between the tunnel mouth and
        // the plinth runs a trench — one tile deep (steel floor, the fall is
        // survivable), but the plinth wall is two tiles of dirt above the
        // trench floor, so what drops in cannot climb out, and the original's
        // only answer is the plank road: a builder bridges the trench at foot
        // level and the swarm walks the wood over the trap. Walkers step down
        // into a one-way hole, diggers burrow the bank and reach the plinth
        // one row too low, blocks hold the rim but never cross, and the bomb
        // supply is zero — leaving one would let a bomber blast the plinth
        // wall into a staircase the crowd could climb, the alternate road the
        // trench was carved to close. Take the cargo to zero and the level
        // loses: `proves: build`.
        skills: { block: 2, bomb: 0, climb: 0, dig: 3, float: 2, build: 12 },
        proves: ['dig', 'build'],
        // #3879 WIND VENT (threat shape): mouth on the plinth's west face blows
        // back over the trench — a floater taken to skip the plank road gets
        // shoved off the plinth's doorstep and into the trench's mouth zone.
        // The road stays the answer; the parachute becomes the trap.
        // #3930 moved the mouth one row up the face (22 → 21): ground walkers
        // now feel the stream, and at row 22 the gust blew straight down the
        // plank road (road walkers carry feet row 23, chest row 22) — a
        // 3.4-c/s headwind vs a 2.3-c/s walk would have erased the crossing
        // the whole board is built on. At rows 20–21 the road (feet row 23)
        // and the doorstep mount (lands at x≥41.48, outside the reach) ride
        // wind-free, while anything PARACHUTING over the trench mouth still
        // meets the shove and drops into the trap.
        vents: [{ x: 41, y: 21, dir: -1, reach: 4 }],
        // #3879 TRAMPOLINES (terrain gadget 2 of 3): two mats on the trench
        // floor, where the one-way drop lands. They change the trap's TEMPER,
        // never its verdict: the apex (2.5 cells) cannot reach the plinth top
        // (a full 2-tile wall), so what falls in still cannot walk out — the
        // plank road stays the only crossing, and `proves: build` rides it
        // byte-identical (the solver's own line runs the wood at row 23 and
        // never sets foot on rock row 24). But a body dropped in gets one
        // theatrical toss before the trench resumes its claim, and the vent's
        // shoveled canopies land on spring instead of steel.
        trampolines: [{ x: 38, y: 24 }, { x: 39, y: 24 }],
        // #3879 TELEPORTS (terrain gadget 3 of 3): maws sunk into the trench
        // floor at either end of the mats, linked as a pair. A tenant of the
        // trap that reaches either mouth is flung to the other and keeps
        // walking — pace, bounce, warp, pace. The trap's law is untouched:
        // the plinth wall still towers two tiles over the floor, so what is
        // in the trench stays in the trench, `proves: build` rides the plank
        // road byte-identical, and while any road-wood lies over a mouth the
        // sky guard seals that mouth dead anyway — the proof cannot warp.
        teleports: [{ x: 37, y: 24, pair: 1 }, { x: 40, y: 24, pair: 0 }],
        build() {
            const c = new Carve()
            c.sky(); c.floor(24)
            // a massif wall-high to the sky: no way over, nothing to bomb but
            // dirt that takes 21 tiles — the route is a chest-high tunnel and
            // the swarm walks it single file behind one digger
            c.rect(14, 2, 32, 23, DIRT)
            // #3859 the west foot: the pace-ground west of the massif was
            // free — bounced walkers shuffle 13 tiles and back forever and
            // pay nothing. The original's ponds sit on the flat precisely to
            // tax that dawdle: water at the western wall puts a cost on the
            // bounce lane (the solver keeps the crowd earning the tunnel
            // instead of pacing — lemcheck proves its script still delivers
            // need with slack).
            for (let x = 0; x <= 2; x++) c.rect(x, 23, x, 24, WATER)
            // #3866 the trench: four tiles where the walk-way drops — the
            // steel floor one step below is survivable, but the plinth rises
            // two full tiles over it, so the drop is a one-way door. Four
            // tiles is the original's road: one plank per step, four wood,
            // then the swarm crosses at foot level and the plinth is a step
            // up from the far plank. The steel lip at the west rim is part of
            // the trap, not scenery: a digger that drops in faces plain dirt
            // at chest height, and the tunneler would chew the walk-away row
            // west until the road collapses into its own trench (a digger in
            // the pit may burrow the plinth bank, but under the walkway's own
            // floor-row it is one row too low to ever reach the door row).
            c.rect(33, 23, 36, 23, STEEL)
            for (let x = 37; x <= 40; x++) c.set(x, 23, AIR)
            // the plinth, raised one tile by the trench (see #3866): a
            // two-tile wall from the trench floor, a one-tile step from the
            // plank road — the road turns a trap into a doorstep. It is
            // STEEL, not dirt, and the reason is the swarm's own digger: a
            // tunneler meets the plinth face at chest height on the bridge
            // (diggage outranks mounts), and a dirt plinth lets it burrow
            // into the mound one row below the door row and lose the exit
            // inside its own tunnel. Steel refuses the chew and still takes
            // the step — the road ends at a doorstep, not a cave mouth.
            c.rect(41, 22, 45, 23, STEEL)
            return c.g
        },
    },
    {
        name: 'THE DOOR', time: 170,
        spawn: { x: 24.5, y: 23, dir: -1 }, exit: { x: 3, y: 22 },
        spawnCount: 10, spawnEvery: 80, need: 6,
        skills: { block: 1, bomb: 2, climb: 0, dig: 0, float: 2, build: 12 },
        proves: ['bomb'],
        build() {
            const c = new Carve()
            c.sky(); c.floor(25)
            // a corridor on the edge of a void: spawn walks WEST to a steel
            // door plugged with one dirt brick (only a bomb opens it), and
            // every bounce off that door until it opens tosses a lemming
            // EAST toward the void at col 31 — a blocker at the rim is the
            // only thing standing between the crowd and a very tall drop.
            c.rect(31, 0, W - 1, H - 1, AIR)
            // #3859 the shore: the void's floor was silent dark — a bounced
            // lemming walked off the rim and splatted unseen below the map.
            // The original's pits answer with the drown: fill the void from
            // the walking row down with open water, so every eastward bounce
            // pays with the drown's splash, sink and tone at the lip. The
            // blocker line at col 30 stands on dry steel, unchanged.
            c.rect(31, 23, W - 1, 26, WATER)
            c.column(20, 0, 21, STEEL)
            c.set(20, 22, DIRT)
            return c.g
        },
    },
    {
        name: 'THE LEDGE', time: 150,
        spawn: { x: 20.5, y: 23, dir: 1 }, exit: { x: 3, y: 22 },
        spawnCount: 9, spawnEvery: 55, need: 5,
        skills: { block: 2, bomb: 2, climb: 0, dig: 0, float: 2, build: 12 },
        proves: ['block', 'bomb'],
        build() {
            const c = new Carve()
            c.sky(); c.floor(25)
            // the crowd shuffles EAST straight toward the void at col 27,
            // and its only way out — the plugged steel door at col 8 — is
            // behind them. The first command cannot be the bomb: it has to
            // be the blocker who stops the first walker from walking off
            // the edge. Take the blocker away and the ledge just drains
            // lemmings into the dark one shuffle at a time.
            c.rect(27, 0, W - 1, H - 1, AIR)
            // #3859 the shore (same law as THE DOOR): the
            // shuffle off col 27 used to end in a splat below the map, felt
            // as a dull thud in the dark. Open water from the walking row
            // down turns every unblocked shuffle into the original's
            // signature drown — splash, sink, tone — and the blockers' job
            // at the rim becomes saving lemmings from the pond, exactly as
            // the original's ledge-with-water levels read.
            c.rect(27, 23, W - 1, 26, WATER)
            c.column(8, 0, 21, STEEL)
            c.set(8, 22, DIRT)
            return c.g
        },
    },
    {
        name: 'THE SHELF', time: 170,
        spawn: { x: 4.5, y: 23 }, exit: { x: 41, y: 22 },
        spawnCount: 10, spawnEvery: 55, need: 6,
        // #3932 board ladder 1/4 — the PLANK-SHELF CLIMB-OVER. The original's
        // boards let a road do more than bridge: the wood lifted a crowd onto
        // terrain it could never reach on foot. Here the moat is two rows deep
        // (the #3908 sloped span's own laying site), so its floor sits BELOW
        // anything the far side offers: both rims are two-tile walls from the
        // steel floor row 25, and what falls in paces cols 20–27 forever —
        // dry, silent, one-way. The only crossing is the road the builder
        // lays inside the moat at row 24; climbing out onto the ground strip
        // at col 24 is the same one-tile mount the road enables, and the
        // shelf beyond (top row 22) is a doorstep from that strip — a wall
        // from anywhere else. Past the shelf the far side drops two rows and
        // the SAME cargo law lays the descent: planks at row 23 down to the
        // exit at body-row 22. Wood is thus twice load-bearing — cross AND
        // climb-over — and zero build leaves the quota stranded in a dry pit
        // (`proves: build`; lemcheck pins the trap empty).
        // Ponds tax the dawdle at both ends: the west pond takes any body
        // pushed back past col 2, and the bay past the door takes overshoots
        // where the far-side road runs out (water is not a shelf — the chain
        // refuses col 44, and bodies walk off the last plank into the drown).
        defaultSkill: 'build',
        skills: { block: 0, bomb: 0, climb: 0, dig: 0, float: 2, build: 12 },
        proves: ['build'],
        build() {
            const c = new Carve()
            c.sky(); c.floor(25)
            // west pond (spawn stands east of it — the tutorial lane walks
            // east; turning back early pays with the drown)
            for (let x = 0; x <= 1; x++) c.rect(x, 23, x, 24, WATER)
            // the moat: cols 20–23, two rows open, steel floor at row 25.
            // Four wide so mounting a rim could never carry you across, and
            // deep so neither rim is a one-tile step from its floor.
            c.rect(20, 23, 23, 24, AIR)
            // the shelf: its top row 22 makes it a two-tile wall from the
            // moat floor and from the bay side, and a one-tile mount from
            // the ground strip the plank road lands on (cols 24–27, surface
            // row 23). DIRT is honest here: the board ships dig:0, and the
            // trap's verdict never depends on the face refusing a chew.
            c.rect(28, 22, 37, 24, DIRT)
            // far side: row 23 carved cols 38–47 — the shelf's descent is a
            // two-row drop the sloped span bridges at row 23, the exit's own
            // body row. The chain stops at the bay (no shelf under water).
            c.rect(38, 23, 47, 23, AIR)
            // the bay: rows 24–25 east of col 43. Overshoots walk off the
            // last plank straight into the drown.
            for (let x = 44; x <= 47; x++) c.rect(x, 24, x, 25, WATER)
            return c.g
        },
    },
    {
        name: 'THE ISLE', time: 170,
        spawn: { x: 4.5, y: 23 }, exit: { x: 36, y: 22 },
        spawnCount: 10, spawnEvery: 55, need: 6,
        // #3932 board ladder 2/4 — THE ISLE, a board the WARP decides. The
        // README's honest gap for teleports was “a board designed around them,
        // where the crossing the solver proves is genuinely decided by the
        // warp rather than sealed under it” — this is that board. Two maws
        // link the banks of a real pond (cols 12–15, two rows of open water):
        // the solver's walkers drown at col 12 (water reads walkable and
        // claims them, #3828/#3859), planks refuse the pond (water is never a
        // shelf, #3866/#3908), and a faller carries no drift, so NOTHING in
        // the solver's vocabulary crosses the water except stepping onto the
        // maw at (11,23) — the whole crowd crosses pond-side by warp, and the
        // exit sits beyond the isle. The proof rides what the warp cannot do:
        // the isle is cut from the mainland by a DRY moat (cols 24–27, steel
        // floor — the SHELF's own laying site), so the quota that lands on
        // rock still needs a cargo road at row 24 to walk out of it. Take the
        // wood and the warp still delivers — to an island, and an island with
        // no bridge is a prison (`proves: build`; lemcheck pins zero-build at
        // zero exits and pins the warp-events IN the replay: tp ≥ need).
        // A vent rows 20–21 off the bank lip blows the pond-side shortcut the
        // board's art shows: a chuted body catches the gust and drifts onto
        // the isle's face — the player's second road. The solver never offers
        // FLOATER (#3827 law), so the drift is never in any proof; a bare
        // body blown off the lip just pays the pond, same as walking.
        skills: { block: 0, bomb: 0, climb: 0, dig: 0, float: 2, build: 12 },
        proves: ['build'],
        vents: [{ x: 11, y: 20, dir: 1, reach: 6 }],
        teleports: [{ x: 11, y: 23, pair: 1 }, { x: 16, y: 23, pair: 0 }],
        build() {
            const c = new Carve()
            c.sky(); c.floor(25)
            // the pond: cols 12–15, rows 23–24 — the full two rows, so every
            // body that steps or falls in is claimed at its own column (law 3
            // of the #3932 probes: water claims only its own cells; there is
            // no drift here to borrow). No solver road can lay over it.
            c.rect(12, 23, 15, 24, WATER)
            // the isle: cols 16–23, dry to its steel floor; the mate maw sits
            // at its west lip (16,23) so a warp arrives WALKING, same row,
            // same direction — the crossing ends mid-stride.
            c.rect(16, 23, 23, 24, DIRT)
            // the dry moat: cols 24–27, two rows open to the steel floor —
            // one-way like the SHELF's (both rims two-tile walls), and the
            // SHELF's own laying site: bodies off the isle lip fall in and
            // pace, while a builder spans it at row 24 and the crowd walks
            // the wood to the mainland's doorstep.
            c.rect(24, 23, 27, 24, AIR)
            // the mainland: cols 28–47, the door at col 36 on the surface
            // row's chest. Overshoot is free land on purpose — the board's
            // teeth are the pond and the moat, not the last ten tiles.
            return c.g
        },
    },
    {
        name: 'THE GORGE', time: 170,
        spawn: { x: 4.5, y: 23 }, exit: { x: 30, y: 22 },
        spawnCount: 10, spawnEvery: 55, need: 6,
        // #3932 board ladder 3/4 — the VENT+FLOAT ASSIST. The wall (cols
        // 14–26, nine rows of dirt off the slab) towers over the walking lane:
        // no step-down, nothing to crest — the solver's road is THROUGH at feet
        // row 22 (chew rows 21–22, floor row 23 stays solid), one digger and
        // the swarm single file — `proves: dig`; take the pick and the board is
        // a wall with a crowd at its foot, exits 0. The board's new idea is the
        // weather on the far side: the vent in the wall's east face blows the
        // exit lane EAST at rows 20–21 (SPIRE's assist law — a tailwind can
        // never strand a board: the exit test runs every tick, so the gust
        // speeds bodies TO the door and past-it is never past-it). Canopies
        // riding the lane outrun the crowd visibly (3.4 vs 2.3 c/s) and a
        // parachute loosed near the doorstep is steered home by the same gust
        // — the original's weather-as-road, inside the family's proven assist
        // shape. (The full windward DELIVERY — a glide across a kill-drop onto
        // a far bank — is NOT this board: see the README's honest entry and
        // the glide math it records.) The west pond taxes the dawdle (the
        // MASSIF's foot). Bar: RETRO.
        skills: { block: 0, bomb: 0, climb: 0, dig: 3, float: 2, build: 12 },
        proves: ['dig'],
        vents: [{ x: 27, y: 21, dir: 1, reach: 6 }],
        build() {
            const c = new Carve()
            c.sky(); c.floor(25)
            // the wall: nine rows above the slab, both faces sheer from the
            // walking row — the pick is the only vocabulary that crosses it
            // (no climb supply; a >3-row walk-off is the DOOR's splat).
            c.rect(14, 16, 26, 24, DIRT)
            // the west pond: the original's tax at the spawn foot — dawdle
            // west and the drown collects you (the MASSIF's precedent lane).
            for (let x = 0; x <= 1; x++) c.rect(x, 23, x, 24, WATER)
            return c.g
        },
    },
    {
        name: 'THE VAULT', time: 170,
        spawn: { x: 4.5, y: 23 }, exit: { x: 34, y: 21 },
        spawnCount: 10, spawnEvery: 55, need: 6,
        // #3932 board ladder 4/4 — the TELEPORTED SHORTCUT INSIDE A TRAP.
        // The vault is a pit whose floor (row 26) sits below anything wood
        // or feet can climb: three steel-tile walls, the sloped span reaches
        // two rows (#3908 — “three rows stays out of reach”), and
        // dig/bomb/climb ship at zero. A full three-row free-fall is the
        // splat (fd crosses 3 before the landing check — the pinned law of
        // #3849), so the door in is a one-row step onto a lip col 12–13 at
        // row 24, then a survivable two-row drop into the deep (cols 14–17).
        // The trap is honest: the lip is a wall behind (the bank towers one
        // over it, and walkers never step up), the deep's walls are three
        // tiles, and even a plank dropped into the deep (a builder CAN span
        // the lip→floor fall at row 25) tops out at the lip — the bank's
        // last row stays dirt over wood over air, a two-tile climb that no
        // mount in the engine answers. What falls in stays in, with ONE
        // exemption: a maw sunk in the floor (16,26) warps a standing body
        // onto the LEDGE — the raised bank (top row 22) that towers one
        // tile over the walking row and is a wall to feet (no step-up) and
        // to wood (nothing to perch within span reach): the warp is the
        // only vocabulary that mounts it. The trap's verdict is inverted
        // honestly: the pit decides the route (every eastbound body drops
        // in — there is no lip to miss), and the warp is the reward for
        // reaching the mouth at the floor's far end instead of pacing blind.
        // Behind the ledge, the SHELF's own two-row moat (cols 31–33, floor
        // row 24) gates the exit — warped bodies still need the cargo road
        // at row 23 to walk the wood and mount the lip at col 34, so
        // `proves: build` rides the board even after the warp, and lemcheck
        // pins both sharper legs: take the wood and the quota sits stranded
        // in its moat (exit 0); take the maws and the crowd paces the
        // vault forever (exit 0). tpHold keeps arrivals off the mate mouth
        // mid-stride (ISLE's law) and no road ever roofs a sky row, so
        // neither mouth can seal (#3931). Bar: RETRO.
        defaultSkill: 'build',
        skills: { block: 0, bomb: 0, climb: 0, dig: 0, float: 2, build: 12 },
        proves: ['build'],
        teleports: [{ x: 16, y: 26, pair: 1 }, { x: 30, y: 22, pair: 0 }],
        build() {
            const c = new Carve()
            c.sky(); c.floor(26)
            // the west pond: dawdle past the spawn and the drown collects
            // you (the family's tax, three rows down to the steel).
            for (let x = 0; x <= 1; x++) c.rect(x, 23, x, 25, WATER)
            // the vault: the door in is the lip (cols 12–13, surface row 24
            // — a one-row step-down off the bank) and then a two-row drop
            // into the deep (cols 14–17 open to the steel floor row 26).
            // Every eastbound body takes that line; nothing walks around it.
            c.rect(12, 23, 17, 23, AIR)
            c.rect(14, 24, 17, 25, AIR)
            // the ledge: one row over the walking lane, cols 28–34 — a wall
            // from the pit floor (three tiles), a wall from the walking row
            // (one tile, and walkers never step up). The mate mouth sits in
            // its crown so the warp arrives WALKING at the same stride.
            c.rect(28, 22, 34, 22, DIRT)
            // the moat: the SHELF's own shape two rows deep off the crown —
            // floor row 24, both rims two-tile walls, the road at row 23 and
            // the mount at col 34 the exit stands on. Cargo after the warp:
            // the shortcut skips the vault, never the carpentry.
            c.rect(31, 22, 33, 23, AIR)
            return c.g
        },
    },
]

export function buildLevel(idx) {
    const lv = LEVELS[idx % LEVELS.length]
    const { build: _build, ...meta } = lv            // functions must not ride in cloneable state
    return { meta, grid: lv.build() }
}
