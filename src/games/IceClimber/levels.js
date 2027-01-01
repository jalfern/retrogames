// ICE CLIMBER CO-OP — mountain construction. Mountains are CARVED out of a
// solid ICE massif in code (the BoulderDash/Lemmings lesson): a rock shell, a
// floor, an air corridor under the ice, and a massif whose shaft is NOT
// authored — the shaft is created by punching, by the planner and by Jon's
// thumbs alike, tile by tile. `scripts/icecheck.mjs` proves every mountain
// with the real planner: it actually bores the column, times the condor and
// stacks a climber on a climber before it may call a summit winnable.
//
// The one piece of authored geometry per mountain:
//   shelf   PLAT row 6, cols 8-10 — the climb ends on it the moment the
//           shoulder flank runs out, because the punched drift column (8)
//           opens straight through it.
//   pocket  the un-punched ice column at 7 keeps a strip of the shelf top on
//           the condor's far side of every patrol — the only safe stand.
//   L3 only PLAT row 3, cols 8-10: the carrot shelf, three cells above the
//           single-jump ceiling of the game (rise 2.1). Nobody is that tall.
// Plus #9556: right-flank silhouette terrain (spur / stacked seracs) that
// gives each mountain its own profile without touching the core above.
//
// Ground beasts (#9465): every mountain walks with one animal on the floor
// row, same fixed-patrol idiom as the condors. The band lives in the OPEN
// approach (cols 1-4) because that is the only ground a full jump (rise 2.1)
// clears — under the massif the jump ceiling is 0.5 and a beast there would
// be a wall, not a dodge. The band's left reach (min - reach) stays clear of
// the trailhead PAIR (#12825: P1 at 2.35, P2 at 2.9 — SPAWN_DX in sim.js),
// so an idle climber is never touched before the walk: min fence 3.7 puts
// both species' reach (0.75) at 2.95 — the pair clear of it by 0.05.
//
// Two species (#9962 scout round 2): FIRST FROST keeps the marching topi.
// CONDOR PASS and THE STACK walk the BEAR instead — the original's charging
// animal: taller (1.35), and it SWEEPS — a 24-tick crouch, a 40-tick
// fence-capped charge at 0.11, 150 ticks of calm — where the topi only
// marches. #12825 aligned the species on one body plan (march 0.025, reach
// 0.75, hw 0.45) on the SAME min fence 3.7, so one quiet window hosts the
// side-by-side pair on every mountain and the hop gate's proven phases
// survive on all three. The sweep commits only with a
// GROUNDED climber inside the reach — a
// proven hop passes over it in air, a stun-walk passes a sleeping bear, the
// hop gate's waiting body holds at the fence outside the zone — so the sweep
// is the bear's and the planner's proof stays its own.
//
// The hammer (#9556): every mountain stocks one at the trailhead post, col 1
// row 31 — one cell above the floor, west of the beast band's whole reach
// (min fence 3.7 - 0.75 = 2.95), so grabbing it is a detour, never a gamble.
//
// Falling icicles (#12901, the deep-gap bundle's first item): the original
// shakes icicles loose from the ceiling over the climb — the corridor under
// the massif IS that ceiling (row 29's underside). FIRST FROST stays the
// no-hazard teach mountain; CONDOR PASS and THE STACK each hang two spikes,
// cols 6 and 9 — flanking the taught bore column 8, so the proven route
// walks clean and an off-column punch is the gamble. The geometry is the
// planner's own arithmetic: the trigger column is 1.2 wide (icicleTrig 0.6),
// a walking body crosses it in ~19 ticks and the shake runs 40 — the route
// to 8.5 is 2.5 cells past the release point of col 6, and col 9's zone
// (8.9-10.1) is never entered on the floor at all (the shelf walks happen
// 24 cells above the ceiling line, where the trigger law cannot reach).

import { W, H, EMPTY, ICE, ROCK, PLAT } from './sim.js'

class Carve {
    constructor() { this.g = new Uint8Array(W * H).fill(EMPTY) }
    set(x, y, t) { if (x >= 0 && x < W && y >= 0 && y < H) this.g[y * W + x] = t; return this }
    rect(x0, y0, x1, y1, t) { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) this.set(x, y, t); return this }
}

function mountain(extra = {}) {
    const c = new Carve()
    c.rect(0, 0, 0, H - 1, ROCK)                 // world walls
    c.rect(W - 1, 0, W - 1, H - 1, ROCK)
    c.rect(1, 0, W - 2, 0, ROCK)                 // sky cap
    c.rect(0, H - 2, W - 1, H - 1, ROCK)         // the floor
    c.rect(5, 6, 9, 29, ICE)                     // the massif — the shaft lives here
    c.rect(8, 6, 10, 6, PLAT)                    // summit shelf
    if (extra.high) c.rect(8, 3, 10, 3, PLAT)    // the carrot shelf (L3 only)
    // #9556: per-stage silhouettes, grown OUTSIDE the invariant core (the
    // massif cols 5-9, the bore col 8, the shelf row 6 cols 8-10, the pocket
    // col 7, the beast band cols 1-4 and the corridor rows 30-31 all stay
    // put). Everything here is right-flank terrain the route never walks:
    // the shelf ops top out at x 10.35, the L3 stack lands on row 3, and the
    // condor patrols at y 4.5 — far above these rows.
    if (extra.spur) c.rect(11, 18, 12, 29, ICE)  // CONDOR PASS: a wind-carved spur
    if (extra.stack) {                           // THE STACK: seracs stacked in steps
        c.rect(10, 24, 12, 29, ICE)
        c.rect(11, 18, 12, 23, ICE)
    }
    return c.g
}

// The condor's vegetables (#7294 scout round 3): the original rotates ten of
// them and one ear of corn buys a climber back. This clone rotates three —
// the trailhead carrot, the middle peak's CORN (the life, carried to the last
// mountain), and the eggplant crown on THE STACK. `veg` rides the level meta
// into makeGame; the sim grants the life at the grab, nextMountain swaps it.
export const LEVELS = [
    {
        // Teach the cut: walk the corridor, punch the massif, ride the flank
        // out onto the shelf, take the carrot. No hazard, one muscle.
        name: 'FIRST FROST',
        spawn: { x: 2.5, y: 32 }, carrot: [10, 5], hammer: [1, 31], veg: 'CARROT',
        beasts: [{ x: 4.8, min: 3.7, max: 4.8, spd: 0.025, dir: -1 }],
        proves: ['dig'],
        build: () => mountain(),
    },
    {
        // The condor owns the shelf. Its patrol stops short of the ice
        // column at 7 — the pocket — and the whole mountain is the dash from
        // pocket to carrot while its back is turned. The audit waits for the
        // bird at the far fence rather than gambling on luck.
        //
        // The nitpickers debut here (#12901 item 2), and only here and on
        // THE STACK: FIRST FROST teaches one muscle and introduces no new
        // hazard — the same doctrine the icicles rode. Two swoopers over the
        // beast band, ONE CLOCK (phase 0 both) and SINGLE-FILE 0.8 apart.
        // The clock is the counterplay and it splits the corridor in halves:
        // at the DIP (y≈31.9) the bird body [31.65,32.15] overlaps a
        // standing/walking body [30.5,32] — the dip kills walkers; at the
        // APEX (y≈28.5) it overlaps a hop's body [28.48,29.98] — the apex
        // kills jumpers. Only the thread survives: launch on the dip family,
        // ride the flight while the birds stay low under the sliding body,
        // land while both birds are still WEST of the landing reach (their
        // dip body would graze the landing feet), then walk out east — the
        // climber outruns the patrol 0.062 to 0.022. Single-file is what
        // makes "both west" possible: a mirror-symmetric pair (x₀+x₁ fixed)
        // is a wall, not a hazard — one bird is always inside the landing
        // reach when the other is west, and no launch ever comes up clean.
        name: 'CONDOR PASS',
        spawn: { x: 2.5, y: 32 }, carrot: [10, 5], hammer: [1, 31], veg: 'CORN',
        birds: [{ x: 12.6, y: 4.5, min: 8.9, max: 13.2, spd: 0.04, dir: -1 }],
        beasts: [{ x: 4.8, min: 3.7, max: 4.8, spd: 0.025, dir: -1, kind: 'bear' }],
        icicles: [{ col: 6 }, { col: 9 }],   // #12901: cols 6+9 flank the taught bore column 8
        nitpickers: [
            { x: 3.6, min: 3.6, max: 5.2, spd: 0.022, dir: 1, phase: 0 },
            { x: 4.4, min: 3.6, max: 5.2, spd: 0.022, dir: 1, phase: 0 },
        ],
        // #12901 item 4: the floor's variety — a snow-topped slab patrols the
        // corridor's east end under the spur (fence 11.0-12.6; the spur's
        // underside at row 29 keeps a rider's head at exactly 30.0, the spur's
        // own ceiling law). PLAT-law stage fabric: up-throughable, landable
        // from above, never blocking sideways; the fence tops out far below
        // the shelf, so no slab is ever a bore bypass. FIRST FROST stays
        // clean — the teach mountain introduces no new furniture.
        slabs: [{ kind: 'slide', y: 31.5, hw: 1.0, min: 11.0, max: 12.6, spd: 0.03 }],
        proves: ['dig', 'dodge'],
        build: () => mountain({ spur: true }),
    },
    {
        // The co-op bill comes due: the carrot shelf hangs three cells over
        // the summit shelf, and the highest jump in the game clears two.
        // The only way up is a climber-shaped stepladder. Silence the
        // shoulder rule and this mountain is a poster, not a level. The
        // carrot sits at the FAR end of that shelf so even a climber riding
        // a head (two cells up, short arm) cannot lean the last step.
        // One nitpicker, quarter-phase off CONDOR PASS's first: the same
        // law on a different clock — the shoulder stack is the new muscle,
        // the corridor read is the one the climber already earned.
        name: 'THE STACK',
        spawn: { x: 2.5, y: 32 }, carrot: [10, 1], hammer: [1, 31], veg: 'EGGPLANT',
        beasts: [{ x: 4.8, min: 3.7, max: 4.8, spd: 0.025, dir: -1, kind: 'bear' }],
        icicles: [{ col: 6 }, { col: 9 }],   // #12901: the stack lives on the shelf, 24 cells above the trigger law
        nitpickers: [{ x: 4.4, min: 3.6, max: 5.2, spd: 0.022, dir: 1, phase: Math.PI / 2 }],
        // #12901 item 4: a vertical lift on col 13 — the one column open on
        // every mountain (rows 1-31 EMPTY on all three). The bottom fence
        // y=30 is boardable by the full jump (rise 2.1 from the floor, apex
        // 29.9); the top fence y=18 steps off WEST onto the serac top (cols
        // 11-12, surface y=18) through the grid law's own shoulder. The lift
        // waits 90 ticks at each end — a clock to read, like the condor's.
        slabs: [{ kind: 'lift', x: 13.5, hw: 0.5, min: 18, max: 30, spd: 0.025 }],
        proves: ['dig', 'shoulder'],
        build: () => mountain({ high: true, stack: true }),
    },
]

export function buildLevel(idx) {
    const lv = LEVELS[idx % LEVELS.length]
    const { build, ...meta } = lv
    return { ...meta, idx, grid: build() }
}
