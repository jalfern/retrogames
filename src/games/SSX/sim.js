// SSX — sim.js : the whole mountain as one pure function of (state, input).
// No DOM, no React, no Math.random — seeded LCG only. This exact module is
// what scripts/ssxcheck.mjs imports in Node, so the race the harness proves
// winnable is the exact race the cabinet rides, tick for tick.
//
// THE CONTRACT (the 2000 original's, honoured):
// - DOWNHILL IS FREE SPEED. Gravity feeds you off the drop; carving and powder
//   take it back. The boost meter is the only engine.
// - TRICKS PAY, LANDINGS COLLECT. A trick only banks on a clean landing; a
//   half-finished flip eats it. Chains multiply up to x4; a bail resets to x1.
// - OVER: takeoff with a FULL meter doubles everything and unlocks the
//   over-the-top names (Frontflip 900, the 1080).
// - BOOST is spent speed: tricks fill the meter, Shift drains it into the
//   hill. A crash dumps half of it.
// - MANUALS (#3901): land a paid trick with the edge held (↓ — the scrub verb,
//   drag and all) and the board rides nose-up; hold it, release clean, and it
//   pays base × hold × chain. The original's ground-combo glue.
// - RACE: three heats, standings points, the mountain decides the champion.
//   SHOWOFF: 90 seconds, pure trick points against the house target.
// - FREERIDE (#7990): the practice ride — one rider, no field, no standings,
//   no clock against you; the line ends the run with the trick sheet.
// - WARMUP (#8002): the instructor's slope — the race's first course cut
//   short at a practice line, one rider, nothing banked; the first race of
//   a session chains off its end.

import { buildCourse, buildWarmupCourse, terrainY, segAt, featureLift, HEATS, WALL_X, tournament, gapAt, expressAt, GAP_X, DS, COURSE_COUNT, venueById, venueCourseIdx } from './course.js'
import { decide, PACE, SKILL, cpuMiss } from './planner.js'

export const FIXED_DT = 1000 / 60

const rollLcg = (g) => { g._rs = (Math.imul(g._rs, 1664525) + 1013904223) >>> 0; return g._rs / 4294967296 }

export const CFG = {
    G: 22,                     // arcade gravity, m/s^2
    top: 30, boostTop: 38,     // m/s ceilings (face plate ~ km/h x3.6)
    STEER: 1.15,               // piste fractions / s at reference speed
    PRESS: 10,                 // #791 analog steer: pressure units / s (full carve ~0.1 s)
    CENT: 0.30,                // centrifugal push in a curve
    spinRate: 300,             // deg / s
    flipRate: 520,             // deg / s while held — an arcade-fast flip
    boostDrain: 26,            // meter / s spent
    boostAcc: 9,
    boostRev: 0.8,             // #791 boost engine: rev/s the bed climbs toward redline
                               // while Shift is held (hum 0→1 in ~1.25 s) — a sustained
                               // rising engine, not a one-shot whine
    boostGain: 0.02,           // meter per trick point — the whole economy
    attractFuel: 22,           // #791 attract demo only: meter/s fed into a HOT input
                               // (inp.fuel) so the showcase rider reaches lips full and
                               // throws OVERs — the original's attract was a highlight
                               // reel. A real input never carries fuel; see planner hot.
    tuckAcc: 3.2,              // m/s^2 the aero tuck (stick/↑) adds on the hill
    scrubDrag: 0.12,           // fraction/s of speed a scrub (stick/↓) checks
    revertPts: 200,            // #791 revert: landing spun the OPPOSITE way to the
                               // takeoff carve pays a style bonus (score, not meter —
                               // the boost economy stays the trick economy)
    revertTake: 0.25,          // edge pressure at takeoff for the carve to "own" a direction
    revertSpin: 120,           // degrees of opposite rotation that commits the revert
    rockBounce: 7.0,           // m/s kicked back off a rock top landed from above (#731)
    rockPts: 200,              // style points for the boulder boop
    bobbleK: 0.85,             // #791 line-bobble: skill-scaled odds a CPU *recovers*
                               // from clipping an obstacle (glance, speed+line loss) instead
                               // of going over the bars — seats miss lines, not just landings
    bobbleDrag: 0.82,          // fraction of speed kept past a clip
    bobbleKick: 0.55,          // lateral knock off the clip, piste fractions
    contactS: 1.05,            // #8455 boardercross contact: half-length of the
                               // longitudinal overlap window between two boards (m)
    contactX: 0.85,            // lateral overlap window (m) — inside it the pack
                               // rides like the original, not like phantoms
    contactDrag: 0.96,         // fraction of speed the TRAILING rider keeps in a
                               // bump — the shove scrubs the rider who lands on it
    contactCd: 45,             // ticks of immunity after a bump: one collision is
                               // one event, not a per-tick drag
    contactGrace: 90,          // the gun bunches the grid; the first 1.5 s of the
                               // run is stagger, not competition — no bumps there
    contactPop: 0.35,          // lateral shove fraction added on top of the push-apart
    contactClose: 0.4,         // m/s of closing speed before boards count as a bump —
                               // the start grid rides at equal speed and must not
                               // phantom-bump into a scrub before the gun
    punchS: 1.8,               // scout round 23 (#10689): the arm swing's reach,
                               // longitudinal (m) — a touch past the board overlap,
                               // because an arm outswings a board
    punchX: 1.3,               // lateral reach (m) — wider than contactX: the swing
                               // crosses lanes the boards never overlap
    punchCd: 100,              // ticks of commitment after a swing (1.7 s): a whiff
                               // costs the same as a hit — the swing commits
    bobbleMeter: 12,           // meter scrubbed off by the obstacle
    bobbleT: 34,               // frames of off-balance wobble after a clip
    invertRate: 420,           // #791 slice 12: deg/s the board rolls about its long
                               // axis while an invert is held — one rotation in ~0.86 s,
                               // arcade-fast like the flips so it fits normal air
    invertPts: 400,            // per full invert rotation (a grab-turned board is worth
                               // more than the grab alone)
    invertCheck: true,         // half-done inverts crash you, same law as flips
    comboCap: 4,
    manualPts: 150,            // #3901 manuals: base pay — held seconds × the chain mult
    manualCap: 1.2,            // seconds of hold that count for full pay (no flat-down farm)
    overDouble: true,
    flipCheck: true,           // half-done flips crash you
    wallCrash: true,
    showoffTime: 90,
    showoffTarget: 8000,
    slack: false,              // the harness flips this to 0.75x trick economy
}

export const PLACE_PTS = [10, 7, 5, 3, 2, 1]
export const CARVE_FADE = 300

// #894 (the #873 answer — Jon picked analogue): the touch pad's physical
// stick tilts map onto the original's dual-stick verbs. `ty` is the stick's
// vertical vector in screen space (-1 = pushed forward/up, +1 = pulled back).
// Forward tilt tucks and commits a FRONT flip (the sim's negative ledger,
// flip === 2); back tilt scrubs and keeps the back flip. A neutral tilt
// commits nothing — the FLIP button alone still throws the default back flip.
export const STICK_TILT = { flip: 0.5, body: 0.4 }
export function flipDirFromTilt(ty) {
    if (ty <= -STICK_TILT.flip) return 2
    if (ty >= STICK_TILT.flip) return 1
    return 0
}
export function bodyFromTilt(ty) {
    return { tuck: ty <= -STICK_TILT.body, scrub: ty >= STICK_TILT.body }
}
const GRABS = [
    { name: 'INDY', back: 1, spot: 'toe' },
    { name: 'MUTE', back: 0, spot: 'toe' },
    { name: 'METHOD', back: 1, spot: 'heel' },
    { name: 'SALISBURY', back: 0, spot: 'heel' },
    { name: 'NOSEGRAB', back: 0, spot: 'nose' },
    { name: 'TAILGRAB', back: 1, spot: 'tail' },
]
// #791 slice 6: the grab's NAME comes from the inputs that reach it —
// steer sign picks the hand, held flip commits the weight fore/aft, held
// scrub presses the heel edge. Front hand leads for regular (even seat),
// goofy (odd seat) mirrors it. The flip commit follows the reach: front hand
// goes nose, back hand goes tail; the findIndex fallback is a safety net for
// table gaps, resolving to the hand's between-feet edge grab.
export function grabKindFor(steer, flipHeld, scrubHeld, stanceFrontLeft) {
    const reachLeft = steer < -0.05
    const back = reachLeft === !!stanceFrontLeft ? 0 : 1
    const spot = flipHeld ? (back ? 'tail' : 'nose') : scrubHeld ? 'heel' : 'toe'
    let k = GRABS.findIndex((g) => g.back === back && g.spot === spot)
    if (k < 0) k = back ? 0 : 1
    return k
}
export const GRAB_NAMES = GRABS.map((g) => g.name)
export const GRAB_POSES = ['grabIndy', 'grabFlat', 'grabMethod', 'grabSalis', 'grabNose', 'grabTail']
const SPINS = ['', '180', '360', '540', '720', '900', '1080']
const NAMES = ['JEFF', 'MAC', 'RIFF', 'SIG', 'TYRONE', 'KAELI']

// #8002 item 4: the rider roster — the original's character select offered
// riders across classes, each with its own statistics; here the six seats
// were only CPU pace caps (no choice, no stats, no class). Eight original
// riders (#9024 — the cabinet wore eight: four at the start, the rest earned
// with circuit results), each carrying three modest multipliers the sim
// ACTUALLY applies: top (the speed ceiling, riding the existing pace law),
// spin (spin + flip rate — the acrobat's air) and tuck (the aero push on the
// hill). Seat 0 is the neutral all-rounder, so makeGame('race') with no pick
// is byte-identical play; the CPU seats keep their pace caps. Seats are
// APPEND-ONLY: the saved unlock book (ssx.riders.v1) holds rider INDICES,
// so reordering would hand a player the wrong riders.
export const RIDER_CLASSES = ['ALLAROUND', 'FREESTYLER', 'DOWNHILLER']
// #8002 item 4 stage 2 — the unlock ladder: `earn` marks an EARNED seat and
// names its gate (progress.js tests the law against the run's book); the
// seats without it ride from the first boot, one per class. The earned law
// is the original's — riders are won with circuit results, not handed out.
// #9024 — the last two seats are the house's top medal tiers: the house
// already pays silver/gold (#9002), and the medals now open riders too.
export const ROSTER = [
    { name: 'JEFF', klass: 'ALLAROUND', stats: { top: 1.0, spin: 1.0, tuck: 1.0 } },
    { name: 'MAC', klass: 'ALLAROUND', stats: { top: 1.02, spin: 1.02, tuck: 1.0 }, earn: 'WIN THE MOUNTAIN' },
    { name: 'RIFF', klass: 'FREESTYLER', stats: { top: 0.98, spin: 1.06, tuck: 1.0 } },
    { name: 'SIG', klass: 'FREESTYLER', stats: { top: 1.0, spin: 1.05, tuck: 1.02 }, earn: 'CLEAR THE HOUSE' },
    { name: 'TYRONE', klass: 'DOWNHILLER', stats: { top: 1.04, spin: 0.97, tuck: 1.05 } },
    { name: 'KAELI', klass: 'DOWNHILLER', stats: { top: 1.03, spin: 0.98, tuck: 1.04 }, earn: 'PODIUM IN THE CIRCUIT' },
    { name: 'NOVA', klass: 'FREESTYLER', stats: { top: 0.98, spin: 1.07, tuck: 1.01 }, earn: 'SILVER IN THE HOUSE' },
    { name: 'VEX', klass: 'ALLAROUND', stats: { top: 1.02, spin: 1.03, tuck: 1.02 }, earn: 'GOLD IN THE HOUSE' },
]
export const RIDER_COLORS = [0x3ec8ff, 0xff4fa3, 0xffc23e, 0x7bff5e, 0xb381ff, 0xff7a3e, 0xff4646, 0x3effd8]

// Scout round 26 (#11045): the board rack. The original strapped a board on
// before the drop and the board's type moved the ride — Prima's guide splits
// them three ways: Freestyle for routes with sudden turns and trick
// opportunities, Alpine for the quick downhill, BX between the two. The mod
// rides the SAME three axes the roster classes use (top/spin/tuck),
// MULTIPLIED onto the picked seat's class stats, so rider identity and board
// choice stack instead of replacing each other. `gate` is an index into
// progress.js RANKS (the original's rank ladder opened boards; two ride from
// the first boot, the third is earned) — the component tests the gate, the
// sim applies whatever id it is handed, the venue law's shape (#9023).
export const BOARDS = [
    { id: 'FREESTYLE', label: 'FREESTYLE', mod: { top: 0.96, spin: 1.08, tuck: 1.0 }, blurb: 'TURNS + TRICK LINES', gate: 0 },
    { id: 'BX', label: 'BX', mod: { top: 1.01, spin: 1.02, tuck: 1.0 }, blurb: 'A BALANCE OF BOTH', gate: 0 },
    { id: 'ALPINE', label: 'ALPINE', mod: { top: 1.06, spin: 0.94, tuck: 1.03 }, blurb: 'THE QUICK DOWNHILL', gate: 1 },
]
export function boardById(id) { return BOARDS.find((b) => b.id === id) || null }
export function boardStats(stats, id) {
    const b = boardById(id)
    if (!b || !stats) return stats
    return { top: stats.top * b.mod.top, spin: stats.spin * b.mod.spin, tuck: stats.tuck * b.mod.tuck }
}

// #11477 scout round 31: the career's mechanical payoff. The original's World
// Circuit paid "experience that grew the rider's stats" as it walked the
// NEWBIE→MASTER ladder (SSX (2000), EA Canada — the #9002 note and English
// Wikipedia's "improved the boarder's abilities"); ours banked the XP and the
// rank but never grew a stat, so a MASTER rode on NEWBIE's numbers. The curve
// is ours and named here (the original's table is not public — the #9002
// law): linear in XP to the MASTER mark, capped there, modest on every axis —
// growth is a reward for the books, not a second game. xp 0 (a fresh book,
// every harness run) is the exact identity: 1 + cap*0 is 1, and x*1 is
// byte-identical in IEEE754, so the pre-growth ride never moves.
export const GROWTH_MAX_XP = 3200   // RANK_XP's MASTER mark (progress.js) — ssxcheck pins the alignment
export const GROWTH_CAP = { top: 0.08, spin: 0.1, tuck: 0.05 }
export function statGrowth(xp) {
    const f = Math.max(0, Math.min(1, (xp | 0) / GROWTH_MAX_XP))
    return { top: 1 + GROWTH_CAP.top * f, spin: 1 + GROWTH_CAP.spin * f, tuck: 1 + GROWTH_CAP.tuck * f }
}
// The one seam: board mod first, career growth on top — the same order the
// select card's bars read, so what the card promises is what the seat rides.
export function grownStats(stats, boardId, xp) {
    const stacked = boardStats(stats, boardId)
    if (!stacked) return stacked
    if (!(xp | 0)) return stacked // a fresh book: the exact pre-growth object, by reference
    const gr = statGrowth(xp)
    return { top: stacked.top * gr.top, spin: stacked.spin * gr.spin, tuck: stacked.tuck * gr.tuck }
}

// #7580: the argument is SECONDS (the HUD passes g.heatT / 60), not ticks —
// the old body read it as ticks, so the race clock swept integer seconds
// through the hundredths field and never rolled a minute.
export const fmtTime = (t) => {
    const total = Math.max(0, t)
    const m = Math.floor(total / 60), s = Math.floor(total % 60)
    const hh = Math.floor((total * 100 + 1e-6) % 100)
    return `${m}:${String(s).padStart(2, '0')}.${String(hh).padStart(2, '0')}`
}

function newRider(i, isP, gridBack, stats) {
    return {
        // #9022: seat 1 is the couch's second human — named P2, never YOU.
        id: i, isP, name: isP ? (i === 1 ? 'P2' : 'YOU') : NAMES[i],
        // #8002 item 4: the player's rider card — null for the CPU seats,
        // which keep the plain pace law.
        stats: stats || null,
        color: RIDER_COLORS[i],
        s: -gridBack * 7, x: ((i % 2) ? 1 : -1) * 0.3 + (i * 0.13), y: 0, vy: 0,
        v: 0, air: false, airT: 0, spin: 0, spinDir: 0, flip: 0, grab: 0, grabKind: 0, stance: i % 2,
        // scout round 41 (#13226): switch stance — 1 rides the hill backwards.
        // The original's racks made stance a board law (English Wikipedia's SSX
        // board list: the ALPINE plate is "not intended for reverse riding",
        // which only reads if reverse riding exists); the series kept the law
        // (SSX3's rider controller carries a switch flag, and its tricks bank
        // with a SWITCH prefix). Ours is one tap, one toggle, per rider.
        back: 0,
        invert: 0, invertSign: 1,
        crouch: false, crouchT: 0, boost: false, boostEdge: false, boostHum: 0,
        tuck: false, scrub: false,
        manual: false, manualT: 0,
        tumble: 0, stomp: 0, stompPow: 0, chain: 0, chainDisp: 0, chainDispT: 0,
        crys: 0, // #8544: the house crystal's multiplier brushed this airtime (0 = none)
        meter: 0, over: false, grind: null, grindT: 0,
        finished: false, classified: false, place: 0, finishT: 0, points: 0,
        lastTrick: null, lastTrickT: 0, score: 0,
        crashes: 0, tricksLanded: 0, bigAir: 0,
        carves: [],
        bounceOb: -1,
        miss: false,
        bobble: 0, bobbleOb: -1,
        hitT: 0, // #8455 ticks of bump immunity left — one collision, one event
        punchT: 0, // scout round 23 (#10689): ticks of the swing's commitment left
        jumpHeld: false, steerSm: 0, press: 0, takeSpin: 0, seedPhase: i * 1.7 + 0.4,
    }
}

export function makeGame(mode = 'race', seed = 0, riderId = 0, opts = {}) {
    // #8002 item 4: the picked rider card rides into the game — seat 0's
    // neutral all-rounder is the default, so an unpicked game is unchanged.
    const pick = ROSTER[riderId] || ROSTER[0]
    // #9022: the couch 2P law — seat 1 is a second human on the same
    // keyboard (desktop option per Jon; the component never sets twoP on a
    // touch device or in an online room). P2's card is the next roster seat
    // after P1's pick — the select screen stays a single-card browse.
    // Warmup stays solo: the coach text names P1's keys and its end books
    // are single-rider, so a 2P session practices via freeride instead.
    const twoP = !!opts.twoP && mode !== 'warmup'
    const p2pick = ROSTER[(riderId + 1) % ROSTER.length] || ROSTER[0]
    // #11045: the picked board's mod stacks onto the human seats' class stats
    // once, here — loadHeat carries r.stats across heats (its newRider call
    // re-reads r.stats), so the rack is chosen on the select screen and rides
    // the whole session's book. Unknown/absent id: byte-identical to before.
    // #11477: the career's XP grows the same seats (statGrowth — capped,
    // identity at 0), so the books' reward is a bigger ride, not just a name.
    const board = boardById(opts.board)
    const seatStats = (pick) => grownStats(pick.stats, board ? board.id : null, opts.xp | 0)
    // #8002 item 5: the warmup rides the opening of the course you are about
    // to race, cut short at a practice line — solo, no clock against you,
    // nothing banked. The component chains the first race of the session off
    // the warmup's end; makeGame('race') itself is byte-identical to before.
    // #9023: the secret venues ride their own slot past the rotation. The sim
    // enforces only the MODE law — a venue rides in the mode it demands
    // (course.js owns the pairing); anything else (unknown id, mode mismatch)
    // is ignored and the game is byte-identical to the pre-venue build. The
    // earn laws live in progress.js; the component checks them before it
    // passes opts.venue.
    const venue = opts.venue ? venueById(opts.venue) : null
    const venueOk = !!(venue && venue.mode === mode)
    const courseIdx = venueOk
        ? venueCourseIdx(venue.id)
        : mode === 'showoff' ? 2 : tournament(seed)[0]
    const g = {
        mode, seed, tick: 0,
        twoP,
        // #9364: the coach's voice knows which hands it is teaching — a touch
        // session hears the stick/chip verbs, not the keyboard's Z/C/X/SHIFT.
        touch: !!opts.touch,
        venue: venueOk ? venue.id : null,
        board: board ? board.id : null, // #11045: which rack the human seats strapped on
        heat: 0, course: mode === 'warmup' ? buildWarmupCourse(courseIdx) : buildCourse(courseIdx),
        phase: 'count', count: 180, runT: 0, heatT: 0,
        // #7990: freeride is the practice ride — one rider, the whole mountain,
        // nobody to beat. The field, the standings and the classify are race
        // furniture; freeride keeps the hill and the trick economy only.
        // #8002 item 5: the warmup rides the same solo law on a short slope.
        // #9022: freeride 2P seats both humans on the practice line — the
        // first to the line ends the session and books BOTH seats' totals.
        riders: mode === 'freeride'
            ? (twoP
                ? [newRider(0, true, 2, seatStats(pick)), newRider(1, true, 2, seatStats(p2pick))]
                : [newRider(0, true, 2, seatStats(pick))])
            : mode === 'warmup'
                ? [newRider(0, true, 2, seatStats(pick))]
                : Array.from({ length: 6 }, (_, i) => newRider(i, twoP ? i < 2 : i === 0, twoP && i < 2 ? 2 : (mode === 'showoff' ? i * 2 : (i === 0 ? 2 : i - 1)), i === 0 ? seatStats(pick) : twoP && i === 1 ? seatStats(p2pick) : null)),
        heatResults: [], standings: [0, 0, 0, 0, 0, 0],
        // #7989: tournament totals — loadHeat rebuilds the riders per heat
        // (tricksLanded/crashes reset to 0), so the end summary reads these
        // accumulated books instead of the final heat's leftovers.
        totTricks: 0, totCrashes: 0, heatPlaces: [], heatTimes: [],
        // #9022: seat 2's parallel books — same laws, own column, so the
        // final sheet can speak for both seats of the couch.
        totTricks2: 0, totCrashes2: 0, heatPlaces2: [], heatTimes2: [], lastHeatPlace2: 0,
        place2: 0, end2: null,
        end: null, why: '', place: 0,
        showoffLeft: mode === 'showoff' ? CFG.showoffTime : 0,
        lastHeatPlace: 0, flash: {},
        coached: {}, // #8002 item 5: which instructor lines have fired (warmup)
        events: [], _rs: (seed * 2654435761 + 101) >>> 0,
    }
    g.riders[0].s = -14
    return g
}

export function loadHeat(g, heat) {
    // #7989: bank the heat being left before the riders are rebuilt — its
    // tricks/crashes books are final (the player is not stepped in heatEnd),
    // and a DNF'd heat still banks its classified place for the summary.
    g.totTricks += g.riders[0].tricksLanded
    g.totCrashes += g.riders[0].crashes
    if (g.lastHeatPlace) g.heatPlaces[g.heat] ??= g.lastHeatPlace
    // #9022: seat 2's parallel books bank by the same law — solo keeps
    // riders[1] a CPU, so the twoP gate keeps this out of the solo path.
    if (g.twoP && g.riders[1]) {
        g.totTricks2 += g.riders[1].tricksLanded
        g.totCrashes2 += g.riders[1].crashes
        if (g.lastHeatPlace2) g.heatPlaces2[g.heat] ??= g.lastHeatPlace2
    }
    g.heat = heat
    g.course = buildCourse(tournament(g.seed)[heat])
    g.phase = 'count'; g.count = 180; g.heatT = 0
    for (const r of g.riders) {
        // #8002 item 4: the rebuild keeps the player's picked card — the
        // roster stats ride every heat, not just the first.
        Object.assign(r, newRider(r.id, r.isP, r.isP ? 2 : r.id - 1, r.stats))
        r.s = (r.isP ? -14 : -(r.id - 1) * 7)
        r.lastTrick = null
    }
    push(g, { type: 'heat', heat })
}

export function push(g, e) { g.events.push(e) }

function evalTrick(g, r, impact = 0) {
    const sp = Math.min(6, Math.floor(Math.abs(r.spin) / 175))
    const fl = Math.round(Math.abs(r.flip) / 360)
    const flOk = !CFG.flipCheck || Math.abs(Math.abs(r.flip) - fl * 360) <= 55 || Math.abs(r.flip) < 140
    if (fl > 0 && !flOk) return { crash: true }
    // #791 slice 12: the invert ledger — full rolls bank, half-done ones eat it.
    const iv = Math.round(Math.abs(r.invert) / 360)
    const ivOk = !CFG.invertCheck || Math.abs(Math.abs(r.invert) - iv * 360) <= 55 || Math.abs(r.invert) < 140
    if (iv > 0 && !ivOk) return { crash: true }
    const spinPts = sp * sp * 50
    const flipPts = fl * 350
    const grabPts = r.grab ? 150 : 0
    const invertPts = iv * CFG.invertPts
    const airPts = r.airT > 1.1 ? 300 + Math.round(r.airT * 60) : Math.round(r.airT * 80)
    const pipeB = r.pipeAir ? 250 : 0
    // #791 revert: the board came off the lip carved one way and lands spun
    // the other way. Style bonus on the score — the meter keeps counting the
    // pre-revert base, so the boost economy stays exactly the trick economy.
    const revert = r.takeSpin !== 0 && r.spin * r.takeSpin < 0 && Math.abs(r.spin) >= CFG.revertSpin
    let base = spinPts + flipPts + grabPts + invertPts + airPts + pipeB
    if (base < 60) return { crash: false, pts: 0 }
    // #9260: the house pays for SHOW. In Showoff a pure-air landing — no
    // spin, flip, grab or invert behind it — banks nothing: the basin's own
    // kickers, brushed by an untouched rider, measured 18,626 pts against the
    // 8,000 house across a full 90 s (zero input, two runs; the default
    // showoff course is the pipes-only BIG AIR BASIN), so the mode's
    // challenge was decorative. A real trick pays exactly as before, and air
    // keeps its full pay in race/freeride/warmup, where it is the economy.
    // The gate sits before the chain climbs, so an idle rider also never
    // builds the x4 chain the paid line feeds.
    if (g.mode === 'showoff' && !spinPts && !flipPts && !grabPts && !invertPts && !revert) {
        return { crash: false, pts: 0 }
    }
    const mult = Math.min(CFG.comboCap, r.chain + 1)
    if (r.over && CFG.overDouble) base *= 2
    const pts = base * mult
    // #8544: the house crystal multiplies the trick's PAY — score only, never
    // the meter (the #3901/revert law: the boost economy stays the trick
    // economy). crys defaults to 1, so every non-crystal run is byte-identical.
    const crys = r.crys > 1 ? r.crys : 1
    const paid = pts * crys
    const revertBonus = revert ? Math.round(CFG.revertPts * mult * (r.over && CFG.overDouble ? 2 : 1)) : 0
    const spinName = SPINS[sp] || ''
    const flipName = fl > 0 ? `${fl > 1 ? 'DOUBLE ' : ''}${r.flip < 0 ? 'FRONT' : 'BACK'}FLIP ` : ''
    const grabName = r.grab ? GRABS[r.grabKind].name + ' ' : ''
    const invName = iv > 0 ? `${iv > 1 ? 'DOUBLE ' : ''}${r.invertSign < 0 ? 'SOLID' : 'NIKE'} INVERT ` : ''
    r.chain = Math.min(CFG.comboCap - 1, r.chain + 1)
    r.chainDisp = mult; r.chainDispT = 150
    r.score += paid + revertBonus; r.tricksLanded++
    if (r.airT > 1.2) r.bigAir++
    r.meter = Math.min(100, r.meter + pts * CFG.boostGain * (CFG.slack ? 0.75 : 1))
    r.lastTrick = `${r.back ? 'SWITCH ' : ''}${r.over ? 'OVER!! ' : ''}${revert ? 'REVERT ' : ''}${flipName}${grabName}${invName}${spinName}${spinName ? '' : 'AIR'}`.trim()
    r.lastTrickT = 150
    push(g, { type: 'land', who: r.id, pts: paid + revertBonus, name: r.lastTrick, mult, over: !!r.over, revert, bigAir: r.airT > 1.2, impact, invert: iv, ...(crys > 1 ? { crystal: crys } : {}) })
    return { crash: false, pts: paid + revertBonus }
}

// #1497: live trick naming. The original spells the trick as you build it —
// "Method 540" grows mid-air — while this game only named tricks on landing,
// so the screen never showed the player what they were inputting. Pure
// function of the rider ledger: no new state, nothing rides stateHash.
// It mirrors evalTrick's naming block exactly (same tables, same order), and
// counts a rotation only once it is locked — past the bank threshold for
// spins, inside the ±55° window flipCheck/invertCheck forgive for flips and
// inverts — so the label only ever says what landing will actually pay. A
// half-done flip stays unnamed in the air: the same lethal warning the real
// thing gives.
function revolvedLocked(deg) {
    const a = Math.abs(deg)
    const q = Math.round(a / 360)
    if (q > 0 && Math.abs(a - q * 360) <= 55) return q
    return Math.floor(a / 360)
}

// #7294 scout round 8: the wipeout callout names the hazard that bit. The
// crash event already carries `what` — the call sites emit gap (crevasse
// span), rock (second contact), tree/rock via ob.kind, wall (valley wall),
// bail (a half-finished trick) and miss (the seeded CPU washout, player
// exempt) — and the pop strip names ROCK BOUNCE, MANUAL, PIPE AIR and every
// trick by name, but a tree hit, a rock hit and a wall hit all read BAIL!:
// at 100 km/h a player learning the course learned nothing about WHAT bit.
// Pure table beside the sim it mirrors (the trickPreview precedent); 'bail'
// keeps its name because the trick is what bit, unknown falls back.
export function crashCallout(what) {
    if (what === 'gap') return 'CREVASS!'
    if (what === 'tree') return 'TREE!'
    if (what === 'rock') return 'ROCK!'
    if (what === 'wall') return 'WALL!'
    return 'BAIL!'
}

export function trickPreview(r) {
    if (!r.air) return ''
    const sp = Math.min(6, Math.floor(Math.abs(r.spin) / 175))
    const fl = revolvedLocked(r.flip)
    const iv = revolvedLocked(r.invert)
    const revert = r.takeSpin !== 0 && r.spin * r.takeSpin < 0 && Math.abs(r.spin) >= CFG.revertSpin
    const spinName = SPINS[sp] || ''
    const flipName = fl > 0 ? `${fl > 1 ? 'DOUBLE ' : ''}${r.flip < 0 ? 'FRONT' : 'BACK'}FLIP ` : ''
    const grabName = r.grab ? GRABS[r.grabKind].name + ' ' : ''
    const invName = iv > 0 ? `${iv > 1 ? 'DOUBLE ' : ''}${r.invertSign < 0 ? 'SOLID' : 'NIKE'} INVERT ` : ''
    // #8544: the banked crystal rides the preview — the preview's law is that
    // it only ever says what landing will actually pay, and a brushed gem
    // multiplies that pay.
    const crysTag = r.crys > 1 ? ` ×${r.crys}` : ''
    return `${r.over ? 'OVER!! ' : ''}${revert ? 'REVERT ' : ''}${flipName}${grabName}${invName}${spinName}${spinName ? '' : 'AIR'}`.trim() + crysTag
}

// #10190: the throw SPENDS the bank. A full meter arms the OVER at the lip —
// and empties on commitment, so the top of the trick economy is a rhythm
// (earn → throw → earn again), not a refund loop where one fill buys double
// pay off every lip until the heat ends. A bail still eats half of whatever
// is left unspent (crash below); the spend happens at the throw, so a bail
// mid-OVER never refunds the arm. keepFuel: the scripted attract witness
// (inp.fuel — "a real input never carries fuel", see CFG.attractFuel) is
// exempt, the way it is exempt from every other earned-meter law: the demo
// stays the highlight reel, the player's economy gains the rhythm.
export function armOver(r, keepFuel = false) {
    r.over = r.meter >= 100
    if (r.over && !keepFuel) r.meter = 0
}

function crash(g, r, what) {
    if (r.tumble > 0) return
    r.tumble = 70
    r.crashes++
    r.chain = 0
    r.v *= 0.22
    r.meter *= 0.5
    r.over = false
    r.spin = 0; r.flip = 0; r.grab = 0; r.air = false; r.grind = null; r.invert = 0
    r.press = 0; r.takeSpin = 0
    r.crys = 0   // #8544: a crash eats the crystal — the multiplier rides a trick that must land
    r.stomp = 0; r.stompPow = 0
    r.bobble = 0
    r.manual = false; r.manualT = 0   // #3901: a bail eats the manual — the chain goes anyway
    push(g, { type: 'crash', who: r.id, what })
}

// #3901 manuals — the original's ground-combo glue. Land a PAID trick with the
// edge held (the same ↓ that #547 made the scrub, drag and all — manuals slow
// you, like the original) and the board rides nose-up until you let go. Release
// clean — or ollie off the next roller, or butter onto a rail — and it pays:
// base × held ratio × chain mult, meter fed at the trick-economy rate (rails
// precedent). The hold caps at CFG.manualCap counted seconds so sitting in a
// manual can never farm Showoff. A crash pays nothing (crash() above).
function endManual(g, r, pay) {
    if (!r.manual) return
    r.manual = false
    const secs = r.manualT
    r.manualT = 0
    const pts = pay && secs > 0
        ? Math.round(CFG.manualPts * Math.min(1, secs / CFG.manualCap) * Math.min(CFG.comboCap, r.chain + 1))
        : 0
    if (pts > 0) {
        r.score += pts
        r.meter = Math.min(100, r.meter + pts * CFG.boostGain * (CFG.slack ? 0.75 : 1))
        r.lastTrick = `MANUAL ${secs.toFixed(1)}s`
        r.lastTrickT = 150
    }
    push(g, { type: 'manual', who: r.id, pts, secs })
}

function riderStep(g, r, inp) {
    const c = g.course
    const dt = 1 / 60
    if (r.punchT > 0) r.punchT-- // scout round 23: the swing's commitment ticks down even mid-tumble
    if (r.tumble > 0) {
        r.tumble--
        r.v = Math.max(6, r.v - 12 * dt)
        r.s += r.v * dt
        r.x *= 0.96
        r.y = terrainY(c, r.s, r.x)
        if (r.tumble === 0) { r.v = Math.min(r.v, 12); push(g, { type: 'up', who: r.id }) }
        return
    }
    if (r.stomp > 0) r.stomp--
    if (r.bobble > 0) r.bobble--
    // #8002 item 4: the player's picked card carries its top multiplier
    // through the same pace law the CPU seats use; an unpicked seat rides 1.
    const st = r.stats
    const pace = r.isP ? (st ? st.top : 1) : PACE[r.id - 1]
    // #791 analog steer: the board loads onto an edge over ~0.1 s of held
    // pressure instead of snapping to full lock — a tap nips, a hold carves.
    // Touch drag distance feeds the target directly (index.jsx); keyboard/pad
    // ±1 feeds the same ramp, so both inputs are pressure-scaled.
    const want = Math.max(-1, Math.min(1, inp.steer || 0))
    r.press += Math.max(-CFG.PRESS * dt, Math.min(CFG.PRESS * dt, want - r.press))
    const steer = r.press
    // scout round 41 (#13226): the switch tap flips stance once per tap, counted
    // not held (the same law the grab latch and the swing ride). Backwards, the
    // world turns with the rider: every steer that moves the board or spins it
    // inverts, so a carve left leans the way the RIDER feels left, not the way
    // the camera's left reads. Drag and edge load keep the raw pressure.
    if (inp.backTap) { r.back = r.back ? 0 : 1; push(g, { type: 'switch', who: r.id, back: r.back }) }
    const steerW = r.back ? -steer : steer

    // ---- rails: grind zone snaps you on and pays trickle ----
    let rail = null
    if (!r.air) {
        for (const rl of c.rails) {
            const s0 = rl.i0 * DS, s1 = rl.i1 * DS
            if (r.s > s0 - 2 && r.s < s1 + 2 && Math.abs(r.x - rl.x) < 0.32) { rail = rl; break }
        }
    }
    if (rail) {
        endManual(g, r, true)   // #3901: butter a manual onto a rail — the hold pays, the rail takes over
        if (!r.grind) { r.grind = rail; r.grindT = 0; r.spin = 0; r.flip = 0; r.invert = 0; push(g, { type: 'grindstart', who: r.id }) }
        r.grindT += dt
        r.tuck = false; r.scrub = false
        r.x += (rail.x - r.x) * 0.4
        r.v = Math.max(r.v, 12)
        r.y = terrainY(c, r.s, rail.x) + 0.18
        r.s += r.v * dt
        const rate = rail.high ? 180 : 90   // #889 high line: double trickle up in the powder band
        const gp = Math.round(rate * dt * 10) / 10
        r.score += gp
        r.meter = Math.min(100, r.meter + gp * CFG.boostGain * (CFG.slack ? 0.75 : 1))
        if (r.s > rail.i1 * DS + 1) {
            const tot = Math.round(60 + r.grindT * rate)
            push(g, { type: 'grind', who: r.id, pts: tot })
            r.grind = null
        }
        return
    }
    r.grind = null

    if (r.air) {
        // ---- AIR: the trick ledger runs here, the landing collects ----
        r.airT += dt
        r.tuck = false; r.scrub = false
        r.vy -= CFG.G * dt
        r.y += r.vy * dt
        r.s += r.v * dt
        r.spin += steerW * CFG.spinRate * (st ? st.spin : 1) * dt
        // #791 doubles: past a second of hang the rotation ledger opens to a
        // second flip — airtime is the limiter (520°/s needs ~1.4 s to bank a
        // DOUBLE), and flipCheck still eats any unfinished attempt.
        const flipCap = (r.over || r.airT > 1.05) ? 720 : 360
        if (inp.flip && Math.abs(r.flip) < flipCap + 20) r.flip += CFG.flipRate * (st ? st.spin : 1) * dt * (inp.flip === 2 ? -1 : 1)
        // #9829 item 1: the touch chip's GRAB is a LATCH, not a press — a tap
        // pulses it on (it holds through the air and banks at landing) and a
        // second tap pulses it off, so the gesture a finger actually makes
        // (a tap, not a hold) scores like the desktop hold at ANY frame rate:
        // the pulse is one input tick per tap, so a tap that fits inside a
        // single frame gap still registers. The held path below is the
        // keyboard's (#844): a held KeyX latches on the first tick that sees
        // it and the latch outlives the key.
        if (inp.grabTap) {
            // the builder presents the count of taps since the last tick — a
            // sub-frame double tap toggles twice (on then off), never merges
            for (let i = 0; i < inp.grabTap; i++) {
                if (r.grab) r.grab = 0
                else { r.grab = 1; r.grabKind = grabKindFor(steerW, inp.flip, inp.scrub, r.stance === 0) }
            }
        } else if (inp.grab && !r.grab) { r.grab = 1; r.grabKind = grabKindFor(steerW, inp.flip, inp.scrub, r.stance === 0) }
        // #791 slice 12: the invert — a grabbed board pushed over about its long
        // axis. Hands on the board (a held grab) are what turn it, and the roll
        // only advances while held, exactly like the flip ledger; steer sign at the
        // first frame picks the direction (NIKE vs SOLID). Half-done rolls crash.
        if (inp.invert && r.grab && Math.abs(r.invert) < 740) {
            if (r.invert === 0) r.invertSign = steerW < -0.05 ? -1 : 1
            r.invert += CFG.invertRate * dt * r.invertSign
        }
        const groundY = terrainY(c, r.s, r.x)
        // #889 crevasse: below the rim over the hole is a gap crash — you get
        // washed out onto the far side with the standard bail penalty.
        if (Math.abs(r.x) < GAP_X) {
            const gp = gapAt(c, r.s)
            if (gp && r.y < gp.rim - 0.2) {
                crash(g, r, 'gap')
                r.s = gp.s1 + DS * 1.5
                r.x = Math.max(-1.2, Math.min(1.2, r.x * 0.5))
                r.y = terrainY(c, r.s, r.x); r.vy = 0
                return
            }
        }
        if (r.vy < 0) {
            // rock tops are bounce pads (#731): descending onto one kicks you
            // back off with style points — a second contact is a crash, and a
            // rock met at ground level still bails (the loop below).
            for (const ob of c.obstacles) {
                if (ob.kind !== 'rock') continue
                const os = ob.i * DS
                if (Math.abs(os - r.s) < DS * 0.9 && Math.abs(ob.x - r.x) < ob.r) {
                    const top = groundY + 1.1
                    if (r.y <= top) {
                        if (r.bounceOb === ob.i) { crash(g, r, 'rock'); return }
                        r.bounceOb = ob.i
                        r.y = top
                        r.vy = CFG.rockBounce
                        r.score += CFG.rockPts
                        r.meter = Math.min(100, r.meter + CFG.rockPts * CFG.boostGain * (CFG.slack ? 0.75 : 1))
                        r.lastTrick = 'ROCK BOUNCE'
                        r.lastTrickT = 150
                        push(g, { type: 'rockbounce', who: r.id, pts: CFG.rockPts, name: 'ROCK BOUNCE' })
                        return
                    }
                }
            }
        }
        // #8544: the house crystals — showoff only, player only (the basin's
        // CPU traffic never spends or scores them, so every CPU line stays
        // byte-identical). One brush spends the gem for the session; the
        // highest tier brushed this airtime is the one the landing banks
        // (max, not last). The band is generous like the rock-bounce check —
        // a crystal is a brush target, not a precision one.
        if (g.mode === 'showoff' && r.isP && c.crystals.length) {
            for (const cy of c.crystals) {
                if (cy.spent) continue
                if (Math.abs(cy.s - r.s) < DS * 1.1 && Math.abs(cy.x - r.x) < 0.6
                    && Math.abs(terrainY(c, cy.s, cy.x) + cy.h - r.y) < 1.0) {
                    cy.spent = true
                    if (cy.mult > r.crys) r.crys = cy.mult
                    push(g, { type: 'crystal', who: r.id, mult: cy.mult, s: cy.s, x: cy.x, h: cy.h })
                }
            }
        }
        if (r.y <= groundY && r.vy < 0) {
            r.y = groundY
            r.air = false
            // #791: landing impact — descent speed at touchdown drives a
            // compression/stomp pose and sizes the spray burst in the renderer.
            // Purely cosmetic state: physics is untouched, but it rides the
            // hash so replays stomp identically.
            const impact = Math.max(0, -r.vy)
            r.stompPow = Math.min(1, impact / 11)
            if (r.stompPow > 0.04) r.stomp = Math.round(8 + r.stompPow * 10)
            // #791: the seat flagged at takeoff washes out on landing —
            // chain and meter go, the field drives past it.
            if (r.miss) { r.miss = false; crash(g, r, 'miss'); return }
            const res = evalTrick(g, r, impact)
            r.pipeAir = false
            if (res.crash) { crash(g, r, 'bail'); return }
            r.spin = 0; r.flip = 0; r.grab = 0; r.airT = 0; r.over = false; r.takeSpin = 0; r.invert = 0
            r.crys = 0   // #8544: the bank consumed the crystal — the next airtime starts clean
            if (res.pts > 0) { /* banked */ }
            // #3901: a paid landing with the edge still held rolls into a manual —
            // the original's way of keeping the combo alive between kickers.
            if (res.pts > 0 && inp.scrub) { r.manual = true; r.manualT = 0; push(g, { type: 'manualstart', who: r.id }) }
            // landing absorption: slope landings keep speed, flat landings shed a little
            const { seg } = segAt(c, r.s)
            r.v *= seg.drop > 0.08 ? 0.97 : 0.9
        }
        return
    }

    // ---- GROUND ----
    const { seg } = segAt(c, r.s)
    r.y = terrainY(c, r.s, r.x)
    const gain = seg.drop * CFG.G * 1.55
    r.v += gain * dt
    r.v -= (Math.abs(steer) * 0.028 + r.v * 0.0018) * r.v * dt
    // scout round 41 (#13226): the ALPINE rack is the quick downhill plate and
    // the original never meant it for reverse riding (English Wikipedia's SSX
    // board list). Backwards on ALPINE the tail drags: a standing speed shed,
    // the board's own law, not a crash — the hill still takes you down, slower.
    if (r.back && g.board === 'ALPINE') r.v *= Math.max(0, 1 - 0.3 * dt)
    if (Math.abs(r.x) > 1) {
        if (r.v > 14) r.v -= (r.v - 14) * 0.9 * dt       // powder drag
    }
    // tuck / scrub (stick or ↑/↓, #547): the aero tuck parting the wind pays,
    // an edge-check scrub bites speed. Steering stays live through both.
    r.tuck = !!inp.tuck
    r.scrub = !!inp.scrub
    if (r.tuck && !r.scrub) r.v += CFG.tuckAcc * (st ? st.tuck : 1) * dt
    if (r.scrub) r.v -= CFG.scrubDrag * r.v * dt
    // #3901 manual hold: the edge stays down, the hold accrues; releasing hands
    // the manual off clean and it pays.
    if (r.manual) {
        if (inp.scrub) r.manualT += dt
        else endManual(g, r, true)
    }
    // boost spend
    const wantBoost = !!inp.boost && r.meter > 0
    if (wantBoost) {
        r.meter = Math.max(0, r.meter - CFG.boostDrain * dt)
        r.v += CFG.boostAcc * dt
        if (!r.boostEdge) { r.boostEdge = true; r.boostHum = 0; push(g, { type: 'boost', who: r.id }) }
        r.boostHum = Math.min(1, r.boostHum + CFG.boostRev * dt)
    } else { r.boostEdge = false; r.boostHum = 0 }
    // #791 attract fuel: only an inp.fuel (hot attract) input carries it, and
    // only the witness rides hot in attract — the race and the field never do.
    if (inp.fuel && r.isP && r.meter < 100) r.meter = Math.min(100, r.meter + CFG.attractFuel * dt)
    r.boost = wantBoost
    const top = wantBoost ? CFG.boostTop * pace : CFG.top * pace
    r.v = Math.max(0, Math.min(top, r.v))

    // crouch / ollie: hold to compress, release to snap off the snow
    if (inp.jump) { r.crouch = true; r.crouchT = Math.min(0.6, r.crouchT + dt) }
    else if (r.crouch) {
        endManual(g, r, true)   // #3901: ollie out of a manual — the butter pays on the way off the snow
        r.crouch = false
        const boostV = 3 + r.crouchT * 4
        r.vy = boostV
        r.air = true; r.airT = 0; r.spin = 0; r.flip = 0; r.grab = 0; r.stomp = 0; r.invert = 0
        armOver(r, inp.fuel)
        r.takeSpin = Math.abs(r.press) >= CFG.revertTake ? Math.sign(steerW) : 0
        r.miss = !r.isP && cpuMiss(g, r)
        push(g, { type: 'jump', who: r.id, small: true })
    }
    r.crouchT = r.crouch ? r.crouchT : 0

    // lateral: steer + the curve's centrifugal push
    r.steerSm += (steerW - r.steerSm) * Math.min(1, 6 * dt)
    const sf = r.v / 30
    const pow = Math.abs(r.x) > 1 ? 0.5 : 1
    r.x += steerW * CFG.STEER * sf * pow * dt
    r.x -= seg.curve * r.v * CFG.CENT * dt
    if (CFG.wallCrash && Math.abs(r.x) >= WALL_X) {
        r.x = Math.sign(r.x) * (WALL_X - 0.12)
        crash(g, r, 'wall')
        return
    }
    const sPrev = r.s
    r.s += r.v * dt
    // #889 express chute: a carved trough carries you past the feature line —
    // the shortcut trades the trick economy for raw mountain speed.
    const ex = expressAt(c, r.s, r.x)
    if (ex > 1) r.s += r.v * dt * (ex - 1)
    // #889 crevasse: ground that gave way swallows a grounded board.
    if (Math.abs(r.x) < GAP_X) {
        const gp = gapAt(c, r.s)
        if (gp) {
            crash(g, r, 'gap')
            r.s = gp.s1 + DS * 1.5
            r.x = Math.max(-1.2, Math.min(1.2, r.x * 0.5))
            r.y = terrainY(c, r.s, r.x)
            return
        }
    }

    // #889 crevasse lip: the crest throws you, deterministically — the wedge
    // auto-launch below is a height lottery and would leave arc-short riders
    // in the hole. Cross the crest at speed and you fly; crawl onto it and
    // the ground-crash above eats you. That's the risky gap.
    if (!r.air && r.v > 12) {
        for (const gp of c.gaps) {
            const crestS = gp.s0 - DS
            if (sPrev < crestS && r.s >= crestS && Math.abs(r.x) < GAP_X) {
                endManual(g, r, true)   // #3901: the crest throws you out of the manual — paid
                r.vy = 4.5 + r.v * 0.16 + r.crouchT * 2.5
                r.air = true; r.airT = 0; r.spin = 0; r.flip = 0; r.grab = 0; r.stomp = 0; r.invert = 0
                armOver(r, inp.fuel)
                r.takeSpin = Math.abs(r.press) >= CFG.revertTake ? Math.sign(steerW) : 0
                r.miss = !r.isP && cpuMiss(g, r)
                push(g, { type: 'jump', who: r.id, power: r.vy, gap: true })
                return
            }
        }
    }

    // obstacles: only bite when you are on their level.
    // #791 line-bobble: the CPU field misses *lines*, not just landings. When a
    // rival clips a rock/tree it should have dodged, a skilled seat glances off
    // and recovers — speed and line lost, but the board keeps rolling — while a
    // bad roll still goes over the bars. The player is never exempt: the same
    // contact at ground level is a straight bailing (the original's rule).
    for (const ob of c.obstacles) {
        const os = ob.i * DS
        if (Math.abs(os - r.s) < DS * 0.9 && Math.abs(ob.x - r.x) < ob.r) {
            const obH = ob.kind === 'tree' ? 2.4 : 1.1
            if (r.y < terrainY(c, r.s, r.x) + obH) {
                if (!r.isP && r.bobbleOb !== ob.i && rollLcg(g) < CFG.bobbleK * SKILL[r.id - 1]) {
                    r.bobbleOb = ob.i
                    r.v *= CFG.bobbleDrag
                    r.x += (ob.x > r.x ? -1 : 1) * CFG.bobbleKick
                    r.meter = Math.max(0, r.meter - CFG.bobbleMeter)
                    r.bobble = CFG.bobbleT
                    push(g, { type: 'bobble', who: r.id, what: ob.kind })
                    continue
                }
                crash(g, r, ob.kind); return
            }
        }
    }

    // auto-launch: the terrain stepping up hard ahead of the board, or the
    // lip running out from under it (the crest of a kicker / pipe wall)
    const dAhead = r.v * 2 * dt + 0.6
    const ahead = terrainY(c, r.s + dAhead, r.x)
    const liftHere = featureLift(c, r.s, r.x)
    const gapLipAhead = c.gaps.some((gp) => r.s >= gp.s0 - 26 && r.s <= gp.s0)
    if (!gapLipAhead && (ahead - r.y > 0.55 || (liftHere > 0.8 && r.y - ahead > 0.3)) && r.v > 12) {
        const lip = segAt(c, r.s)
        endManual(g, r, true)   // #3901: a lip launches you out of the manual — paid
        r.vy = Math.max(4.5, liftHere * 1.9) + r.v * 0.11 + r.crouchT * 2.5
        r.air = true; r.airT = 0; r.spin = 0; r.flip = 0; r.grab = 0; r.stomp = 0; r.invert = 0
        armOver(r, inp.fuel)
        r.takeSpin = Math.abs(r.press) >= CFG.revertTake ? Math.sign(steerW) : 0
        r.miss = !r.isP && cpuMiss(g, r)
        r.pipeAir = c.pipes.some((p) => lip.i >= p.i0 - 1 && lip.i <= p.i1 + 1)
        push(g, { type: 'jump', who: r.id, power: r.vy, pipe: r.pipeAir })
    }

    // carve tracks: hard steering bites grooves into the slope; they fade in ~5 s
    if (r.isP && r.v > 8 && Math.abs(steer) > 0.45) {
        r.carves.push({ s: r.s, x: r.x, t: g.tick })
        if (r.carves.length > 420) r.carves.splice(0, r.carves.length - 420)
    }
    while (r.carves.length && g.tick - r.carves[0].t > CARVE_FADE) r.carves.shift()
}

function finishCheck(g, r) {
    // #7764: a classified rider is locked — the DNF book at the window close
    // is the official one, even if one crosses the line during the pause.
    if (r.finished || r.classified) return
    const finishS = g.course.finish * DS
    if (g.mode === 'freeride') {
        // #7990: the line ends the practice ride with the trick sheet — score,
        // tricks, bails — and banks no standings points (there is no field to
        // place), never opens the ride-out window and never classifies. The
        // session books are the totals, the way showoff banks them.
        if (r.s >= finishS) {
            r.finished = true
            r.finishT = g.heatT
            // #9022: the 2P session books BOTH seats — by seat index, not by
            // finisher, so a P2 first-to-line never books into P1's column.
            g.totTricks = g.riders[0].tricksLanded
            g.totCrashes = g.riders[0].crashes
            g.totTricks2 = g.riders[1] ? g.riders[1].tricksLanded : 0
            g.totCrashes2 = g.riders[1] ? g.riders[1].crashes : 0
            g.end = 'done'
            // #7294 scout: the practice ride's sheet names the ride time too —
            // the #8650 law for the solo mode: the clock the HUD just showed is
            // the number the sheet keeps, not a number that dies at the line.
            g.why = `FREERIDE DONE — ${r.score} pts · ${r.tricksLanded} tricks · ${r.crashes} bails · ${fmtTime(r.finishT / 60)}`
            push(g, { type: 'finish', who: r.id, place: 1, t: r.finishT })
        }
        return
    }
    if (g.mode === 'warmup') {
        // #8002 item 5: the practice line ends the warmup with the sheet —
        // tricks, bails, score — and banks nothing: no place, no standings,
        // no heat book. The warmEnd beat coasts the rider to a halt under
        // the WARMUP COMPLETE card; the end chains the session's first race.
        if (r.s >= finishS) {
            r.finished = true
            r.finishT = g.heatT
            g.phase = 'warmEnd'; g.heatT = 0
            push(g, { type: 'warmDone', tricks: r.tricksLanded, crashes: r.crashes, score: r.score })
        }
        return
    }
    if (g.mode === 'showoff') {
        if (r.s >= finishS) { r.s = 60; push(g, { type: 'loop', who: r.id }) }
        return
    }
    if (r.s >= finishS) {
        r.finished = true
        r.finishT = g.heatT
        r.place = 1 + g.riders.filter((q) => q.id !== r.id && q.finished).length
        g.standings[r.id] += PLACE_PTS[Math.min(5, r.place - 1)]
        r.points = g.standings[r.id]
        push(g, { type: 'finish', who: r.id, place: r.place, t: r.finishT })
        if (r.isP) {
            // #9022: books are per seat — rider 1's finish rides into the P2
            // column, so P1's "each heat" row stays the seat's own.
            if (r.id === 0) {
                g.lastHeatPlace = r.place
                // #7588: the player's place in THIS heat, banked the moment the line
                // is crossed — the final table's "each heat" row reads it back.
                g.heatPlaces = g.heatPlaces || []
                g.heatPlaces[g.heat] = r.place
                // #8650: the time is the race's own number — the sim has always
                // booked r.finishT at the line, and the interlude/final sheet now
                // read it back. Player-only book, mirroring heatPlaces; a DNF'd
                // heat banks no time (the sheet renders it as a dash).
                g.heatTimes = g.heatTimes || []
                g.heatTimes[g.heat] = r.finishT
            } else {
                g.lastHeatPlace2 = r.place
                g.heatPlaces2 = g.heatPlaces2 || []
                g.heatPlaces2[g.heat] = r.place
                g.heatTimes2 = g.heatTimes2 || []
                g.heatTimes2[g.heat] = r.finishT
            }
            // #9022: the 2P heat opens the ride-out only when EVERY human
            // seat has crossed — P1's finish waits on P2's line, so both
            // seats' books are honest when the interlude reads them.
            if (!g.twoP || g.riders.every((q) => !q.isP || q.finished || q.dnf)) {
                // #11423 (scout r30): the World Circuit's cut law — the
                // original's circuit runs preliminary, semi-final and final
                // heats and "you need a top-three finish to go through"
                // (English Wikipedia citing the PS2 manual; tickle.io's SSX
                // guide, checked 2026-11-11). A human seat outside the top
                // three ends its circuit run here; the tournament never
                // quietly rides the heats left. The final heat never cuts —
                // there is no next heat to advance to.
                if (g.mode === 'race' && g.heat < HEATS - 1) {
                    const seats = [g.lastHeatPlace, g.twoP ? g.lastHeatPlace2 : null].filter((pl) => pl != null)
                    const out = seats.find((pl) => pl > 3)
                    if (out != null) g.cut = { heat: g.heat, place: out }
                }
                g.phase = 'heatEnd'; g.heatT = 0
            }
        }
    }
}

// #7764: when the ride-out window closes, the field is classified the way a
// race classifies DNFs — by distance covered. Unfinished riders take the
// places after the finishers, in `s`-descending order, and bank PLACE_PTS, so
// the standings the interlude overlay and the final table show are a race
// instead of a one-rider sweep with five zeros. Finishers keep their line
// books; classified riders are locked (see finishCheck).
function classifyField(g) {
    const finishers = g.riders.filter((r) => r.finished).length
    const dnf = g.riders.filter((r) => !r.finished).sort((a, b) => b.s - a.s || a.id - b.id)
    for (const [i, r] of dnf.entries()) {
        r.classified = true
        r.place = finishers + 1 + i
        g.standings[r.id] += PLACE_PTS[Math.min(5, r.place - 1)]
        r.points = g.standings[r.id]
        push(g, { type: 'classified', who: r.id, place: r.place })
    }
    const p = g.riders[0]
    if (!p.finished) g.lastHeatPlace = p.place
    // #9022: seat 2's DNF place books by the same rule into its own column.
    if (g.twoP && g.riders[1] && !g.riders[1].finished) g.lastHeatPlace2 = g.riders[1].place
}

// #8002 item 5: the instructor — the original's warmup taught the verbs on
// the slope itself, and this is that voice. Each line fires ONCE, on the
// state it teaches: the sim owns the clock (`g.coached` is the fired book),
// the component only renders the card. The lines name OUR controls — the
// wording is original, nothing is borrowed from any game's script.
// #9364: `ptext` is the same lesson in the touch hands — the stick, the
// GRAB/FLIP/INV chips and the BST button are what a phone actually shows
// (#894: one FLIP button, stick tilt picks its direction), so the coach
// never names a key the player cannot press. Lines with no key in them
// (land, line) carry no variant.
const WARMUP_COACH = [
    { key: 'carve', when: (g) => g.runT >= 90, text: '← → CARVE — THE EDGE IS YOUR STEERING WHEEL · ↑ TUCK FOR SPEED', ptext: 'STICK ← → CARVE — THE EDGE IS YOUR STEERING WHEEL · STICK ↑ TUCKS FOR SPEED' },
    { key: 'air', when: (g, r) => r.air && r.airT > 0.3, text: 'IN THE AIR: ← → SPINS · Z BACK FLIP · C FRONT FLIP · X GRAB — LAND THEM FLAT', ptext: 'IN THE AIR: STICK ← → SPINS · FLIP + STICK TILT FLIPS · GRAB HOLDS — LAND THEM FLAT' },
    { key: 'land', when: (g, r) => r.tricksLanded >= 1, text: 'TRICKS PAY WHEN YOU LAND THEM CLEAN — CHAINS CLIMB TO x4' },
    { key: 'boost', when: (g, r) => r.meter >= 100, text: 'METER FULL — SHIFT BOOSTS IT INTO THE HILL · TAKEOFF FULL = OVER, DOUBLE POINTS', ptext: 'METER FULL — BST BOOSTS IT INTO THE HILL · TAKEOFF FULL = OVER, DOUBLE POINTS' },
    { key: 'manual', when: (g, r) => r.manual, text: 'MANUAL — LAND A TRICK HOLDING ↓ AND RELEASE CLEAN TO PAY IT', ptext: 'MANUAL — LAND A TRICK HOLDING STICK ↓ AND RELEASE CLEAN TO PAY IT' },
    { key: 'line', when: (g, r) => r.s > g.course.finish * DS - 60 * DS, text: 'PRACTICE LINE AHEAD — RIDE IT OUT AND HEAT ONE BEGINS' },
]
function coachWarmup(g, r) {
    if (g.phase !== 'run') return
    for (const c of WARMUP_COACH) {
        if (!g.coached[c.key] && c.when(g, r)) {
            g.coached[c.key] = true
            push(g, { type: 'coach', text: g.touch && c.ptext ? c.ptext : c.text })
        }
    }
}

// #8455: the pack rides like the original — SSX (2000) is boardercross and
// "contact is part of the competition": a rider who lands on another shoves
// them off their line. A pairwise pass after the per-rider step: overlapping
// boards push each other apart laterally, the TRAILING rider pays a speed
// scrub into the bump, spray flies and a thunk sounds — and nobody crashes,
// because contact is competition, not failure. Solo modes (freeride, warmup)
// carry one rider, so the pass is a no-op there. Deterministic: fixed pair
// order, no randomness, so stateHash stays replayable.
export function contactPass(g) {
    const rs = g.riders
    for (const r of rs) if (r.hitT > 0) r.hitT--
    for (let i = 0; i < rs.length; i++) {
        for (let j = i + 1; j < rs.length; j++) {
            const a = rs[i], b = rs[j]
            if (a.tumble || b.tumble) continue
            if (a.air || b.air) continue // airborne riders pass over the pack
            if (a.hitT > 0 || b.hitT > 0) continue // one collision, one event
            const ds = b.s - a.s
            if (Math.abs(ds) >= CFG.contactS) continue
            const dx = b.x - a.x
            if (Math.abs(dx) >= CFG.contactX) continue
            // a bump needs closing speed: the start grid rides at equal speed and
            // must not phantom-bump into a scrub before the gun
            const closing = ds > 0 ? a.v - b.v : ds < 0 ? b.v - a.v : 0
            if (closing <= CFG.contactClose) continue
            const side = dx === 0 ? (a.id < b.id ? 1 : -1) : Math.sign(dx)
            const shove = (CFG.contactX - Math.abs(dx)) * 0.5 + CFG.contactPop * 0.5
            a.x -= side * shove
            b.x += side * shove
            a.x = Math.max(-WALL_X + 0.2, Math.min(WALL_X - 0.2, a.x))
            b.x = Math.max(-WALL_X + 0.2, Math.min(WALL_X - 0.2, b.x))
            // the rider catching up lands on the board in front: the bump scrubs them
            const trailing = ds > 0 ? a : b
            trailing.v *= CFG.contactDrag
            a.hitT = b.hitT = CFG.contactCd
            push(g, { type: 'contact', who: trailing ? trailing.id : a.id, at: b.id, s: (a.s + b.s) / 2, x: (a.x + b.x) / 2 })
        }
    }
}

// Scout round 23 (#10689) — the original's other half of the pack: SSX (EA
// Canada, 2000) "allows and encourages slamming opponents out of the race"
// (MobyGames' own line), a well-timed right-stick swing knocks a rival off
// their board (Edge's interview; Eurogamer's "Road Rash-style jolts"). Our
// pack was physical but passive — contactPass shoves, never strikes. This is
// the swing: a pending tap (inp.punchTap, the #9829 tap-count law) commits
// the rider to ONE swing; the nearest rival inside the arm's reach — grounded,
// not already down, not bump-immune — goes over the bars through the very
// crash() a bail uses, so the tumble, the spray, the meter dump and the
// recovery all ride existing law. A whiff costs the same cooldown as a hit:
// the swing commits, mashing never does. The planner is cold (it never emits
// punchTap — the #3901 manual law), so CPU lines, the attract demo and every
// WATCH replay stay byte-identical: punch is the player's verb alone.
export function punchPass(g, r, taps) {
    if (!taps || r.tumble > 0 || r.air || r.punchT > 0 || r.finished) return false
    r.punchT = CFG.punchCd
    let best = null, bestD = Infinity
    for (const o of g.riders) {
        if (o === r) continue
        if (o.tumble > 0 || o.air || o.hitT > 0 || o.finished) continue
        const ds = Math.abs(o.s - r.s)
        if (ds >= CFG.punchS) continue
        const dx = Math.abs(o.x - r.x)
        if (dx >= CFG.punchX) continue
        const d = ds + dx * 2
        if (d < bestD) { bestD = d; best = o }
    }
    if (!best) return false
    crash(g, best, 'punch')
    push(g, { type: 'punch', who: r.id, at: best.id, s: (r.s + best.s) / 2, x: (r.x + best.x) / 2 })
    return true
}

export function step(g, inp = {}, inp2 = {}) {
    if (g.end) return
    g.tick++

    if (g.phase === 'count') {
        g.count--
        if (g.count % 60 === 0 && g.count > 0) push(g, { type: 'count', n: Math.ceil(g.count / 60) })
        if (g.count <= 0) { g.phase = 'run'; push(g, { type: 'go' }) }
        return
    }
    if (g.phase === 'warmEnd') {
        // #8002 item 5: the rider coasts to a halt under the WARMUP COMPLETE
        // card (no input, no books) for a beat of 150 ticks, then the end
        // fires and the component chains the session's first race.
        g.heatT++
        riderStep(g, g.riders[0], {})
        if (g.heatT >= 150) {
            const p = g.riders[0]
            g.end = 'warm'
            g.why = `WARMUP COMPLETE — ${p.tricksLanded} tricks · ${p.crashes} bails · ${p.score} pts`
            push(g, { type: 'warm', tricks: p.tricksLanded, crashes: p.crashes, score: p.score })
        }
        return
    }
    if (g.phase === 'heatEnd') {
        // the rest of the field rides out while the standings breathe
        g.heatT++
        for (const r of g.riders) { if (!r.isP) { riderStep(g, r, decide(g, r)); finishCheck(g, r) } }
        // #10232 scout round 15: the ride-out is the moment the field ARRIVES,
        // and it rides the same physical law as the run. The old heatEnd
        // stepped the riders but never ran the pass, so boards converging on
        // the line ghosted through each other — 0 contact events against
        // 10-15 overlapping pairs per tournament on the blind-autopilot legs
        // (seeds 0/1/5). The shove, the spray read and the thunk all ride this
        // one pass: deterministic, fixed pair order, replayable hashes.
        contactPass(g)
        // #7764: the line closes at 240 — whoever is still short of it is
        // classified by progress there, and the standings breathe with the
        // real numbers for a beat (90 ticks) before the next heat loads.
        if (g.heatT === 241) classifyField(g)
        if (g.heatT > 331) {
            if (g.cut) {
                // #11423: the cut ends the circuit run — the sheet names the
                // heat that cut it, the way the original sent a rider home.
                // #11673: bank the cut heat's books first — endHeatEnd never
                // runs on this path, and without the bank the summary reads
                // the pre-heat totals (tricks banked: 0 after a trick heat).
                bankHeatBooks(g)
                g.end = 'cut'
                g.why = `OUT OF THE CIRCUIT — P${g.cut.place} in the ${g.cut.heat === 0 ? 'PRELIMINARY' : 'SEMI-FINAL'}; the top three go through`
                push(g, { type: 'cut', heat: g.cut.heat, place: g.cut.place })
            } else if (g.heat >= HEATS - 1) endHeatEnd(g)
            else loadHeat(g, g.heat + 1)
        }
        return
    }

    g.runT++
    if (g.mode !== 'showoff') g.heatT++
    const p = g.riders[0]
    // #9022: a finished seat coasts — in 2P, P1 can cross the line while P2
    // is still riding. Solo flips phase on the same tick the finish books,
    // so the guard never fires there and the run stays byte-identical.
    if (!p.finished) { riderStep(g, p, inp); finishCheck(g, p) }
    // scout round 23 (#10689): the swing resolves on the tick it is thrown —
    // before the pack pass, so a rider put on their back by a punch is already
    // tumbling when contactPass scans (it skips tumbled boards, as always).
    if (inp.punchTap) punchPass(g, p, inp.punchTap)
    if (g.mode === 'warmup') coachWarmup(g, p) // #8002 item 5: the instructor speaks
    // #9022: seat 2 rides its own input — the CPU loop below skips every isP
    // seat, so P2 is only ever stepped through inp2.
    if (g.twoP && g.riders[1] && !g.riders[1].finished) {
        riderStep(g, g.riders[1], inp2)
        finishCheck(g, g.riders[1])
        // scout round 24 (#10774): seat 2's swing resolves on the tick it is
        // thrown — the same law seat 1's rides above, other hand. punchPass
        // holds the reach, the commitment and the crash, so the jolt, the
        // spray, the meter dump and the recovery all ride existing law.
        if (inp2.punchTap) punchPass(g, g.riders[1], inp2.punchTap)
    }
    for (const r of g.riders) {
        if (r.isP) continue
        riderStep(g, r, decide(g, r))
        finishCheck(g, r)
    }
    // #8455: boards bump — the pack is physical, like the original. The gun's
    // stagger is not competition: no bumps in the first 1.5 s of the run.
    if (g.runT >= CFG.contactGrace) contactPass(g)

    if (g.mode === 'showoff') {
        g.showoffLeft -= 1 / 60
        if (g.showoffLeft <= 0) {
            // #7989: showoff is one 90 s session — its books are the totals.
            // #9022: the 2P session books BOTH seats' totals and the house
            // falls if EITHER seat beats the target.
            g.totTricks = p.tricksLanded
            g.totCrashes = p.crashes
            const q = g.twoP ? g.riders[1] : null
            g.totTricks2 = q ? q.tricksLanded : 0
            g.totCrashes2 = q ? q.crashes : 0
            g.end = p.score >= CFG.showoffTarget || (q && q.score >= CFG.showoffTarget) ? 'win' : 'time'
            g.why = g.end === 'win' ? `SHOWOFF CLEARED — ${p.score} pts beats the house ${CFG.showoffTarget}` : `THE CLOCK KEEPS IT — ${p.score}/${CFG.showoffTarget} pts`
            push(g, { type: g.end, score: p.score, target: CFG.showoffTarget })
        }
    }

    // face-plate rank among the field
    p.place = 1 + g.riders.filter((q) => q.id !== 0 && q.s > p.s).length
    // #9022: seat 2's chip gets its own rank — the same law, its own mirror.
    if (g.twoP && g.riders[1]) g.riders[1].place = 1 + g.riders.filter((q) => q.id !== 1 && q.s > g.riders[1].s).length
}

// #8002: the face-plate rank law lives in the sim so the Node audit can pin
// it. `place` is booked at the line and the live place rides the run ticks;
// through the countdown the sim has no place yet, and the chip must keep the
// design's P1 — never the P0 of a rider the field has not ranked. Showoff
// never shows a place at all, and neither does freeride (#7990): there is no
// field to place. Display only: nothing here writes `place`.
export function rankLabel(g, seat = 0) {
    if (g.mode === 'showoff') return 'SHOWOFF'
    if (g.mode === 'freeride') return 'FREERIDE'
    if (g.mode === 'warmup') return 'WARMUP' // #8002 item 5: no field to place
    // #9022: seat picks the mirror — solo callers keep the default and the
    // string is byte-identical to before.
    return `P${(g.riders[seat] || g.riders[0]).place || 1}/6`
}

// #11673 (scout r33): the books of the heat that just ended, banked into the
// tournament totals. loadHeat banks before a rebuild; endHeatEnd banks the
// final heat; the CUT (#11423) ends the circuit with neither a rebuild nor an
// endHeatEnd — it must bank too, or the summary reads the pre-heat totals:
// a 33-trick preliminary cut at P4 printed `tricks banked: 0 · bails: 0`
// under a ride that popped INDY AIRs all the way to the line.
function bankHeatBooks(g) {
    const p = g.riders[0]
    g.totTricks += p.tricksLanded
    g.totCrashes += p.crashes
    if (g.lastHeatPlace) g.heatPlaces[g.heat] ??= g.lastHeatPlace
    // #9022: seat 2's books bank by the same law into the parallel column.
    const q = g.twoP ? g.riders[1] : null
    if (q) {
        g.totTricks2 += q.tricksLanded
        g.totCrashes2 += q.crashes
        if (g.lastHeatPlace2) g.heatPlaces2[g.heat] ??= g.lastHeatPlace2
    }
    return q
}

function endHeatEnd(g) {
    // #7989: the final heat's books are never loaded out — bank them here so
    // the summary reads the tournament, and the DNF place like loadHeat does.
    const q = bankHeatBooks(g)
    const p = g.riders[0]
    g.heatResults.push({ heat: g.heat, place: g.lastHeatPlace })
    // #9022: P1's place reads the CPUs only — P2 races the seat, not the
    // field. opp=-1 matches no id in solo, so the solo book is byte-identical.
    const opp = q ? 1 : -1
    const best = Math.max(...g.standings.filter((_, i) => i !== 0 && i !== opp))
    g.place = 1 + g.standings.filter((v, i) => i !== 0 && i !== opp && v > g.standings[0]).length
    g.end = g.standings[0] >= best && g.standings[0] > 0 ? 'win' : 'lose'
    g.why = g.end === 'win' ? `MOUNTAIN CHAMPION — ${p.points} standings points` : `THE FIELD TOOK IT — ${p.points}/${best} points`
    if (q) {
        // #9022: P2's sheet speaks the same law against the CPUs only —
        // seat 0 is excluded too, or P1 would "beat" itself for the crown.
        const best2 = Math.max(...g.standings.filter((_, i) => i !== 0 && i !== 1))
        g.place2 = 1 + g.standings.filter((v, i) => i !== 0 && i !== 1 && v > g.standings[1]).length
        g.end2 = g.standings[1] >= best2 && g.standings[1] > 0 ? 'win' : 'lose'
    }
    push(g, { type: g.end, points: p.points, standings: [...g.standings] })
}

// player score convenience
export const playerScore = (g) => g.riders[0].score

export function stateHash(g) {
    let h = 0x811c9dc5
    const add = (str) => { for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193) } }
    add(`${g.tick}|${g.heat}|${g.phase}|${g.mode}|${g.end}|${g.showoffLeft.toFixed(2)}|${g.count}`)
    // #9022: the 2P flag rides the hash — solo hashes stay exactly as pinned.
    if (g.twoP) add('|2P')
    // #9023: the venue rides the hash the same way — rotation rides keep
    // their pinned hashes byte-identical, venue rides are their own world.
    if (g.venue) add(`|${g.venue}`)
    for (const r of g.riders) {
        add(`|${r.id}:${r.s.toFixed(2)},${r.x.toFixed(3)},${r.y.toFixed(2)},${r.v.toFixed(2)},${r.vy.toFixed(2)},${r.spin.toFixed(1)},${r.flip.toFixed(1)},${r.meter.toFixed(1)},${r.chain},${r.score},${r.tumble},${r.finished ? 1 : 0},${r.air ? 1 : 0},${r.tuck ? 1 : 0}${r.scrub ? 1 : 0},p${r.press.toFixed(3)},ts${r.takeSpin},st${r.stomp}:${r.stompPow.toFixed(2)},bb${r.bobble},iv${r.invert.toFixed(1)},mn${r.manual ? 1 : 0}:${r.manualT.toFixed(2)}`)
        // scout round 41 (#13226): the stance rides the hash the #9022 way —
        // conditional, so every ride that never switches keeps its hash
        // byte-identical and a switched run is its own world.
        if (r.back) add(`|bk${r.id}`)
    }
    return (h >>> 0).toString(16)
}

export function cloneGame(g) { return JSON.parse(JSON.stringify(g)) }
