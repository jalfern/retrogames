// GRIND CITY — the thinking autopilot (#3394).
//
// planner.js recites: fixed waypoints, fixed choreography. Honest, proven — and
// exactly the gap #3394 names: it shows the park is winnable, not that the
// trick system is deep. This module THINKS instead: at every trick decision it
// pushes candidate press-schedules through the REAL sim (sim.step — the same
// pure physics the player rides), scores what actually happens, and commits the
// best schedule it found. The route stays a route (drive() mirrors planner's
// steering, pump, push and grind balance — route knowledge is earned human
// line, not choreography); what the search owns is WHEN to pop, grab, flip,
// pump and manual. Same approach state ⇒ same chosen schedule: planning is a
// pure function of the sim state, so attract stays deterministic end to end.
//
// The witness line (planner v0) is untouched — grindcheck still grades exactly
// that bot. This is style v3, the fourth attract loop's rider. And since
// #3941 slice 40 it rides the ground ladder too: held-steer Manual candidates,
// proven through the same rollout — the thinking loop says 360! 540! 720! for
// real.

import { step, unpackIn, CARVE, TURN, PLANT_SLOPE, PLANT_SPEED } from './sim.js'
import { WP } from './planner.js'
import { GAP_LIP, LETTERS } from './park.js'

// #3941 slice 60 — letter anchors derive from the park's LETTERS table (see
// planner.js for the law); the searched line homes on the same fixtures the
// cabinet draws. Exported with WP_V3 so grindcheck can grade the anchor law.
const LIT = (k) => LETTERS.find((l) => l.k === k)

const DT = 1 / 60   // the sim's fixed timestep (step's default — rollouts ride 60 Hz)

// #3941 slice 46 — TEACH THE PLANT. v3 rides the park's SECOND LINE, the one
// no classic loop ever rides. The first draft spent the drop-in's speed on the
// plant and then starved the gap: trench flight needs ~7.5 m/s AT the kicker,
// the plaza caps driven speed at PUSH_CAP 6.5, and measured 5.7 at the lip left
// the flight short of the far lip — energy, not steering; no route-shape closes
// it. So the line RESHAPES around the physics: the gap keeps the classic's fuel
// (the witness's own first legs: drop-in → T → kicker → trench at ~8), and the
// plant gets the park's second speed source — the pipe's EAST RIM exit hands
// back ~what the drop-in paid in (~8 m/s at rim height) — aimed SOUTH instead
// of at the plaza: a left carve in the flat corridor between the trench's north
// lip (z=4) and the quarterpipe's toe (z≈8) carries ~6 into the base, the face
// shows slope ≥0.70 @ speed ≥3.0, and the plant converts the climb into a pop
// that pays on the transition it lands back on (a REVERT chains behind it — the
// attract says WALL PLANT for real, and the roll-out proves it before the press).
// Roof-cresting the plant is this line's honest gap (README): cresting wants
// ~6.5 m/s AT the press; the gap-first line feeds the gate ~3.3 — the ledger,
// not a steering miss. Letters are order-free (slice 24: the win fires at
// whatever letter lands last; S rides the drop-in, T the run-up, E the gap
// landing, K the pipe floor, A closes after the wall). planner.js stays
// byte-identical — WP, the witness line, the rail/spot choreography are the
// planner's, none of them moves.
// #3941 slice 47 — THE SECRET BOWL. The classics' attract modes always skated
// the hidden part of the park, and this park has one: the bowl east of the
// plaza, off every driven line (#3246). v3 now rides it. The trench landing
// (~7.5 m/s, letter A banked) runs EAST past the trench corner and pours down
// the bowl's NW rim through the gem hoard; the far rim climb is the plant's
// own gate rewritten in bowl geometry — slope crosses PLANT_SLOPE at r≈0.75
// (the (1−r²)^0.7 wall steepens toward vertical at the rim), height ≈ −1.35 m,
// and the rim-to-press drop hands back 2·G·1.35 ≈ 35 m²/s² on top of the
// driven entry, so speed at the gate is far above PLANT_SPEED 3.0 (pump adds
// more). The plant pops the board over the lip and pays on the rim transition
// it lands back on (the Revert is the rim cashing the plant), then the line
// drains west through the hoard, pumping, back into the classic pipe leg
// that slice 46 left intact. The honest shape: waypoint 7 sits past the rim,
// and the rim can be seeped over without the plant (measured: 27 ticks, h≈0,
// nothing paid) — the plant commits because it BUYS the exit: the same escape
// priced by the line's own value law is worth ~1090 pts more pressed (plant +
// Big Air + Revert, five seeds identical). Waypoint 7 exists so the route
// asks the question; the rollout answers before the press. Letter order is
// untouched (E lands before the detour, K and A after it) and the quarterpipe
// plant of slice 46 stays — the attract now teaches WALL PLANT at TWO sites,
// the quarterpipe AND the secret wall. planner.js still byte-identical.
// #3941 slice 48 — THE RICHER BOWL LINE. The hoard is a plus of six gems around
// the bowl centre; slice 47's floor waypoint sat on the centre line and paid two.
// Walking it 0.7 m north onto the hoard's UPPER ARC (wp 6 → (26.7,7.0), r 1.6)
// takes the fall line past FOUR of the six at ≈7.2 m/s, and the deeper feed lifts
// the plant's pop past MEGA_RISE — the bowl press pays MEGA AIR and its apex
// clears the lip by ≈1.3 m: the pop now exits the hole, landing on the plaza past
// the rim (the crest exit slice 47 priced as the gap). Honest trades, measured:
// the flat plaza landing pays no Revert (the rim cash moves to coping +
// quarterpipe — the plant buys height, the rim cashes it), and the two SOUTH
// gems (24,6)/(26,4) stay player-only: the lower floor line that sweeps them
// spends the feed on the wiggle and the rim seeps over unpaid — no press ever
// cashes on that shape (probe-measured: the V5 line pays gems instead of verbs).
// planner.js stays byte-identical; wp 7 (the plant's route anchor) unmoved.
// #3941 slice 53 — THE ROOF LINE, RIDING. The deck has hung above the attract
// since #3246, and slice 46 parked wp 16 on its NOSE (z 16.5): the plant pop
// carried the rider to z ≈16.4 and wp 17 turned it home before the deck's own
// prize row — the four gems along z = 18 — ever entered its reach. Measured
// first (rule 8): the arrival is 2.5–2.9 m/s ON the deck, and drive()'s own
// push law (flat, <5) walks it north — a push-line, not the crawl slice 48
// refused (min roof-grounded speed 2.3, five seeds identical). So wp 16 now
// asks for the gem row itself (−16,18) and a fresh waypoint runs the line WEST
// along the coping to (−21,18): the attract rides the park's second line for
// ~115 ticks and banks its two middle gems (+200, t2066/t2309-ish). The far
// gems (−26/−11,18) stay player-only — measured, not assumed: a wp that only
// kisses the deck (z 16.5 r 2.0) spends 194 ticks and collects NOTHING; the
// row IS the prize or the leg is dead weight. The roof-CREST plant stays
// player-only exactly as slice 52 left it — the searched press still sits at
// z ≈11.5/slope 0.72 (wall branch) and the deck-bound line crosses the lip
// band below PLANT_SPEED: a crawl is not a plant, and the lip candidates the
// probe offered never beat the base on the line's own value law. planner.js
// byte-identical; sim, RUN_V and every other verb's pins untouched. The
// searched line re-grounds at **28446/t2360**: +200 is exactly the two gems,
// +115 the deck ride; witness v0 stays 19530/t1035.
// #3941 slice 54 — THE BIG BOWL. The park's deepest feature hung off every
// driven line exactly as the secret once did: a 5 m hole at (38,−7) (park.js)
// no attract had ever ridden. v3 now drops into it: the secret pop's landing
// east of the rim runs the apron shoulder and over the NE rim, falls to the
// floor (y −4.9 — the deepest point any attract line has touched) and climbs
// the SW rim through the same plant gate as the others — press t829 slope 0.71
// speed 5.45, pop rising ≈2.9 m (MEGA) almost to rim height — and pays west-
// bound straight at the letter lanes. Measured first (rule 8), shape-swept: the
// deep dip won (a shallow one reaches only y −3.55 and presses slower at the
// gate, 4.99 vs 5.45 — the deeper the fall, the hotter the press, the higher
// the pop). Five seeds identical: **31546/t2894** — +3100 over 534 ticks vs
// slice 53's 28446/t2360, THREE WallPlants (the park's third press site, the
// bowl's own rim), zero bails, seven gems + secret untouched. Honest ledger:
// the exit is a crawl — the plant's KEEP scrubs the roll and the rim exit
// leaves ~2 m/s for the pushed leg to rebuild (and the flat plaza landing pays
// no Revert, slice 48's precedent — the plant cashes itself). The leg buys the
// park's deepest line at ≈5.8 pts/tick in an attract whose story is hidden
// holes. planner.js byte-identical; witness frozen at 19530/t1035; the searched
// line moves for the bowl, not for a press.
export const WP_V3 = [
    { x: 5, z: -16, r: 3.0 },       // bottom of the drop-in (speed — the gap's fuel)
    { x: 4, z: -4.5, r: 2.0 },      // gap-lane aim (slice 60: K rides the lip ahead, not the lane)
    { x: GAP_LIP.x, z: GAP_LIP.z, r: 1.5 },   // kicker lip — launch the trench on drop-in speed (slice 60: K sits here)
    { x: LIT('A').x, z: LIT('A').z - 0.5, r: 2.6 },  // letter A's arm, past the trench (slice 60: derived)
    { x: 14.5, z: 11.0, r: 2.6 },   // slice 47 — east past the trench corner, the bowl run
    { x: 23.0, z: 8.0, r: 2.2 },    // the bowl's NW rim — pour down into the hoard
    { x: 26.7, z: 7.0, r: 1.6 },    // slice 48 — the hoard's upper arc: a floor line north pays FOUR gems
    { x: 31.2, z: 3.0, r: 2.0 },    // past the SE rim — the climb/PLANT leg; the pop
                                     // carries the board to this point mid-air, and the line drains west through the hole
    { x: 37.0, z: -5.5, r: 1.4 },   // slice 54 — THE BIG BOWL floor: drop its NE rim to
                                     // the 5 m bottom (the park's deepest point, never ridden)
    { x: 28.0, z: -11.0, r: 2.0 },  // slice 54 — past the bowl's SW rim: the climb/PLANT
                                     // leg again; the pop carries the board west to this point mid-air
    { x: 16.0, z: 4.0, r: 3.0 },    // run west across the plaza (the pushed leg)
    { x: -4.0, z: 3.0, r: 3.5 },    // mid plaza
    { x: -25, z: 4, r: 3.5 },       // pipe mouth (the classic's entry)
    { x: LIT('T').x, z: LIT('T').z, r: 1.2 },    // letter T at the U-turn apex on the floor (slice 60: derived)
    { x: -44, z: 0, r: 2.4 },       // far coping — pop (slice-46's grab fix pays it), the U-turn reverses east
    { x: -25, z: -2, r: 3.0 },      // exit the pipe EAST over the rim — ~8 m/s back out
    { x: -17, z: 7.0, r: 1.6 },     // carve left in the flat corridor (trench lip z=4,
                                    // wall toe z≈8) — southbound at ~6 into the quarterpipe base
    { x: -15.2, z: 13.6, r: 1.0 },  // INTO the face — slope crosses PLANT_SLOPE at z≈11.2;
                                    // consumed during the plant's climb/air leg
    { x: -16.0, z: 18.0, r: 1.2 },  // slice 53 — the deck's gem row: ride up the nose, push to z 18,
                                     // bank the (-16,18) gem — the roof line's prize, not its doorstep
    { x: -21.0, z: 18.0, r: 1.2 },  // slice 53 — run the line WEST along the coping to the second gem
    { x: -14.5, z: 11.5, r: 2.2 },  // roll over the north crest: the face pays ~8 m/s, northbound
    { x: LIT('E').x, z: LIT('E').z, r: 1.9 },      // letter E — the closing letter, the win fires here (slice 60: derived)
    { x: -2, z: 12, r: 5.0 },      // cruise tail
]

// #3941 slice 40 — schedule steer is AUTHORITY, not an OR. When a word names a
// direction, it replaces the waypoint steer for that tick (drive() homes on the
// next waypoint and reverses against a held spin — slice 38's proof); words that
// name no direction leave route steering untouched. One merge, used by rollout
// AND both live overlay sites, so proof always equals execution.
const steerMerge = (p, w) => {
    if (w.left && !w.right) { p.left = true; p.right = false }
    else if (w.right && !w.left) { p.right = true; p.left = false }
}

/** Full copy of a live sim state — every field sim.step mutates. Rollouts
 *  mutate clones only; grindcheck pins that a search never touches the live
 *  board (a rollout that leaks is a save-scum on the attract). */
export function cloneSim(s) {
    const c = { ...s }
    c.letters = { ...s.letters }
    c.goalsDone = { ...s.goalsDone }
    c.chain = s.chain.slice()
    c.events = []
    c.grind = s.grind ? { ...s.grind } : null
    c.stall = s.stall ? { ...s.stall } : null
    c.manual = s.manual ? { ...s.manual } : null
    c.airTrick = s.airTrick ? { ...s.airTrick } : null
    c.stats = { ...s.stats }
    return c
}

export function makeSearchBot(start = {}) {
    return {
        thinks: true,
        i: start.i ?? 0, cool: 0, rc: 0, nSearch: 0, nCommit: 0,
        wasAir: false, wasGrind: false,
        sched: null, sc: 0,          // committed overlay words
        mDone: false, rDone: false, cDone: false, gDone: false, pDone: false, bpDone: false, bcDone: false,
        mKind: false,                // #10852 — the committed schedule is the line's manual (re-arm carrier)
    }
}

// Route/pump/balance driving — mirrors planner's non-choreography rules on
// RAW state fields (planner reads its rounded JSON view; the searcher works
// at full precision because it also rolls the clone forward).
export function drive(s, bot) {
    const pad = { left: false, right: false, up: false, down: false, a: false, b: false }
    if (s.phase !== 'play') return pad
    if (s.grind) {
        if (s.grind.bal > 0.12) pad.left = true
        if (s.grind.bal < -0.12) pad.right = true
        bot.wasAir = false
        bot.wasGrind = true
        return pad
    }
    // slice-46: the v3 second-line carries no rail leg — a post-grind waypoint
    // skip would jump the letter order; the route advances honest on arrival.
    if (s.x <= -43.5 && Math.cos(s.heading) < -0.05) {
        pad.right = true
        if (s.lastSlope > 0.18 && !s.air) pad.b = true
        return pad
    }
    if (bot.i === 14 && s.x < -30 && Math.cos(s.heading) > 0.2) bot.i = 15
    if (bot.i < WP_V3.length) {
        const w = WP_V3[bot.i]
        if (Math.hypot(s.x - w.x, s.z - w.z) < w.r) bot.i++
        const err = Math.atan2(w.z - s.z, w.x - s.x) - s.heading
        const e = ((err + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI
        const st = Math.max(-1, Math.min(1, e * 2.6))
        if (st > 0.12) pad.right = true
        if (st < -0.12) pad.left = true
    }
    if (s.lastSlope > 0.18 && s.speed < 10 && !s.air) pad.b = true
    // #3941 slice 32 — the thinker PUSHES. The planner's honest press (slice
    // 29, #3406) was the one drive rule v3's mirror missed: pump joined the
    // mirror, push never did, so every rollout priced a rider who never kicks
    // (honest gap since slice 29). Mirrored verbatim: |slope| < 0.18,
    // speed < 5, grounded — the coach chip's teaching domain (slice 30), and
    // every kick the sim grants is pressed (|lastSlope| ≤ gm, so gm < 0.18
    // implies the mirror's gate; the one residual per line is the cross-slope
    // the planner's own |slope| view carries — the press costs nothing there).
    // Disjoint from pump (x > 0.18 vs |x| < 0.18): one crouch, one verb. Now
    // every candidate AND every base is priced on a line that kicks, and the
    // THINKING attract visibly pushes off the stalled plazas it used to crawl.
    if (Math.abs(s.lastSlope) < 0.18 && s.speed < 5 && !s.air && !s.grind) pad.b = true
    if (bot.cool > 0) bot.cool--
    return pad
}

// ── candidate schedules ────────────────────────────────────────────────────
// Words are packIn layouts (a=16, b=32) so merge/rollback is one number.
// #3941 slice 46 — the grab gets its own edge PAST the sim's 0.05 s air gate:
// the old release was 2 ticks, so the re-press landed on at.t = 3·(1/60) =
// 0.049999… — strictly below `at.t > 0.05` (sim.js) — and the press then HELD,
// so no later tick ever rose. Every v3 grab therefore paid 0 and every pop
// priced understated (measured: coping candidates pts=0). The witness's own
// choreography releases 13 ticks (planner.js seq 1..13, press at 14); mirror
// that spacing here — proof now prices the grab the rider actually catches.
const popSched = (off, grab, flip) => {
    const w = []
    for (let t = 0; t < off; t++) w.push(0)
    w.push(16)                       // ollie (A edge)
    w.push(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0)   // release — clear the grab gate, then edge
    if (grab) for (let t = 0; t < 24; t++) w.push(16)
    w.push(0)
    if (flip) { w.push(0, 0, 32, 0) }   // flip tap mid-air
    return w
}
const manualSched = (off, hold) => {
    const w = []
    for (let t = 0; t < off; t++) w.push(0)
    for (let t = 0; t < hold; t++) w.push(16)
    return w
}
// #3941 slice 40 — the manual LADDER (slice 38's ground 360+). Press A at `off`
// (the landing grace), capture steer from relative tick 1 and hold it through the
// rung ticks (each held tick keeps the extension hold alive); release A when the
// final half-turn completes, banking the named size. Rungs derive from the sim's
// own numbers: commit ~t 0.35 (relative 21), MANUAL_SPIN_RATE 400°/s → 27 ticks
// per half-turn → rungs at relative ~48/75/102, completions at ~75/102/129.
// steerLen covers the LAST rung it asks for; aLen presses until the completion
// tick so the bank lands the named Manual (360 = 2 halves, 720 = 4).
const ladderSched = (off, dir, steerLen, aLen) => {
    const w = []
    for (let t = 0; t < off; t++) w.push(0)
    const st = dir > 0 ? 2 : 1   // packIn: left 1, right 2 — steer AND A together
    for (let t = 0; t < aLen; t++) w.push(16 | (t >= 1 && t < steerLen ? st : 0))
    return w
}

// kind → { candidates: word[][], horizon, grace } . Order matters: the scan
// is first-max (ties fall to the EARLIER candidate) so the choice is stable.
function candidates(s, bot) {
    // Window starts at z 1.6 — the kicker's usable face. A pop off the lower
    // slope (z<1.5) flies flat into the trench (measured: lands at z≈9 short
    // of the far lip, stalls in the hole). The offsets then search up the
    // lip so the searched line keeps the letter-E approach the witness rides.
    if (bot.i === 2 && !s.air && !s.grind && !s.manual && s.z > 1.6 && s.z < 3.6 && s.speed > 3.5 && !bot.gDone) {
        // (i===2 = the kicker waypoint is the target — the planner's own gate index)
        const c = []
        for (const off of [0, 3, 6, 9]) { c.push(popSched(off, true, false)); c.push(popSched(off, true, true)) }
        // PROVEN AIR: a gap plan commits only if the rollout actually clears the
        // trench. A prettier-but-short pop landing in the hole is worth less
        // than waiting one more search tick on the pumping kicker face.
        return { kind: 'gap', cands: c, hz: 320, need: 'gap' }
    }
    // #3941 slice 46 — THE PLANT candidate. The route (WP_V3) parks the thinker
    // mid-climb; this fires on the sim's OWN gate, spelled in raw state:
    // grounded, `lastSlope ≥ PLANT_SLOPE` (sim.js sets lastSlope = slope on the
    // very ground tick the ollie branch prices — the same quantity the plant
    // answers to), `speed ≥ PLANT_SPEED` (you drive into a wall; a crawl is not
    // a plant). Candidates are 1-tick A edges at 0–3 ticks — press now, or let
    // the face keep steepening and re-think (rc=4): the window is the wall's.
    // hz 240 so the commit sees the WHOLE convert: the climb popped into vy,
    // the crest clearance, the banked WallPlant at the clean landing (pay()
    // line 663 — a bail returns null and dies by the law every air obeys),
    // and the clock the KEEP-scrubbed ride costs after it.
    // #3941 slice 47 — THE SECRET BOWL plant. Same sim gate as the quarterpipe
    // press (grounded, slope ≥ PLANT_SLOPE, speed ≥ PLANT_SPEED), but spelled on
    // the bowl's far rim while the route homes on waypoint 7 — a point past the
    // rim that no climb reaches WITHOUT the plant. The candidates are the same
    // 1-tick A edges at 0–3; the rollout prices the pop out of the hole (plant
    // event on the wall, plant:paid on the plaza landing, the westbound leg it
    // buys). The base rollout is the honest counterfactual — circling the bowl —
    // so this gate commits the plant or the attract visibly stalls in the hole.
    if (bot.i === 7 && !s.air && !s.grind && !s.manual && s.lastSlope >= PLANT_SLOPE && s.speed >= PLANT_SPEED && !bot.bpDone) {
        const c = []
        for (const off of [0, 1, 2, 3]) {
            const w = []
            for (let t = 0; t < off; t++) w.push(0)
            w.push(16)                       // A rising edge on the bowl wall
            w.push(0)
            c.push(w)
        }
        return { kind: 'plantb', cands: c, hz: 240 }
    }
    // #3941 slice 54 — THE BIG BOWL plant. Same sim gate as both earlier presses,
    // spelled on the west rim of the park's deepest feature while the route homes
    // on waypoint 9 — a point past that rim. The 5 m hole pays double the secret's
    // rim-to-press drop, so the press arrives hot and the pop flies the board out
    // of the hole westbound, straight at the letter lanes.
    if (bot.i === 9 && !s.air && !s.grind && !s.manual && s.lastSlope >= PLANT_SLOPE && s.speed >= PLANT_SPEED && !bot.bcDone) {
        const c = []
        for (const off of [0, 1, 2, 3]) {
            const w = []
            for (let t = 0; t < off; t++) w.push(0)
            w.push(16)                       // A rising edge on the big bowl's wall
            w.push(0)
            c.push(w)
        }
        return { kind: 'plantc', cands: c, hz: 240 }
    }
    if (bot.i === 17 && !s.air && !s.grind && !s.manual && s.lastSlope >= PLANT_SLOPE && s.speed >= PLANT_SPEED && !bot.pDone) {
        const c = []
        for (const off of [0, 1, 2, 3]) {
            const w = []
            for (let t = 0; t < off; t++) w.push(0)
            w.push(16)                       // A rising edge on the wall
            w.push(0)
            c.push(w)
        }
        return { kind: 'plant', cands: c, hz: 240 }
    }
    if (bot.i === 14 && !s.air && !s.grind && !s.manual && s.x <= -41.0 && s.speed > 4 && !bot.cDone) {
        const c = []
        for (const off of [0, 2, 4, 6]) { c.push(popSched(off, true, false)); c.push(popSched(off, true, true)) }
        c.push(popSched(2, false, false))
        return { kind: 'coping', cands: c, hz: 320 }
    }
    // slice-46: the rail candidate retires from v3's line. Its pop sits on the
    // pipe-exit leg, and the grind bleeds the ~9 m/s the trench flight needs —
    // v3's showcase is the PLANT (the rail loops v4/v5 keep their own demo).
    // manual off a landing: press inside the grace window, hold, release.
    // #3941 slice 40: the ladder rungs join the candidate space — the plain
    // manuals keep their moments (order is first-max, ties fall earlier), and
    // the horizon grows to 240 so the commit can SEE a 720 bank and the clock
    // the ride spends after it (slice-31 doctrine: the view must reach the
    // law's whole aftermath, or the commit is blind).
    if (bot.wasAirLanded && s.manualT > 0 && !s.manual && !s.air && bot.cool === 0 && !bot.mDone) {
        bot.mDone = true
        const c = []
        for (const dir of [1, -1]) {
            c.push(ladderSched(0, dir, 49, 77))      // Manual360
            c.push(ladderSched(2, dir, 49, 77))
            c.push(ladderSched(0, dir, 76, 103))      // Manual540
            c.push(ladderSched(0, dir, 103, 130))      // Manual720
            c.push(ladderSched(2, dir, 103, 130))
        }
        return { kind: 'manual', cands: [manualSched(2, 25), manualSched(2, 45), manualSched(6, 40), ...c], hz: 240 }
    }
    return null
}

// Roll one schedule through the real sim. Returns outcome facts; a bail is
// fatal (score −∞ equivalent via null), grinds end the rollout, the tail past
// the landing waits out the 0.6 s bank so banked points count honestly.
export function rollout(s0, bot0, words, hz) {
    const c = cloneSim(s0)
    const b = { ...bot0, sched: null, sc: 0 }
    const score0 = c.score
    const l0 = Object.keys(c.letters).length
    const sx = c.x, sz = c.z
    let wasAir = c.air, landed = !c.air, post = 0, ticks = 0, killed = false
    let grindHit = false, bail = false
    // slice-31 landing facts: direction the line asked for vs direction the
    // board arrives with, and the hardest downward beat of the air.
    const hdg0 = c.heading
    let vyDown = 0, landHdg = null
    // #3941 slice 33 — burn: the m/s this rollout scrubs into carve drag,
    // the sim's own drag quantity (CARVE·|turn|·min(v,8)) counted on ground
    // ticks — air/grind/stall ticks return from step before the drag line.
    // #3941 slice 40 re-ground: ticks where a manual is SPINNING are exempt.
    // SCRUB_K prices the clock cost the horizon truncates — but a held steer in
    // a manual spin isn't route steering, it's the trick verb (the board pivots
    // on the tail; that drag is trick-execution, and the slice-40 widened
    // manual horizon measures the ride's clock cost INSIDE the window now).
    // Charging the visible half again is the double-count slice 33's own
    // derivation refused. Exempt in base and candidates alike — symmetric law.
    let burn = 0
    for (let t = 0; t < hz; t++) {
        const d = drive(c, b)
        if (c.grind) { grindHit = true; killed = true }
        if (!killed && t < words.length) {
            const w = unpackIn(words[t])
            d.a = d.a || w.a
            d.b = d.b || w.b
            d.down = d.down || w.down
            steerMerge(d, w)
        }
        if (!c.air && !c.grind && !c.stall && !(c.manual && c.manual.spin)) {
            const st = (d.right ? 1 : 0) - (d.left ? 1 : 0)
            burn += CARVE * Math.abs(st) * TURN * DT * (0.55 + Math.min(1, c.speed / 6) * 0.45) * Math.min(c.speed, 8)
        }
        step(c, d)
        ticks++
        if (c.phase === 'tumble') { bail = true; break }
        if (c.air) vyDown = Math.max(vyDown, -c.vy)
        if (wasAir && !c.air && !c.grind) { landed = true; landHdg = c.heading }
        wasAir = c.air
        // U-turn letters (T since the slice 59 relabel) arrive ~120 ticks
        // after a coping landing — the view must be open that long or the
        // search cannot see the law that keeps the letter line (seed-7
        // trace: T banked at post 118). Slice 31
        // opened the view further: the aftermath of a landing — the second
        // launch, the chain it banks, the letters it feeds or starves — keeps
        // unfolding past 150; 240 post-landing ticks is where the loose-bleed
        // line's shape becomes visible to the commit.
        if (landed && !c.air && !c.grind) { post++; if (post > 240) break }
        if (grindHit) break
    }
    const swing = landHdg === null ? 0 :
        Math.abs(((landHdg - hdg0 + Math.PI * 3) % (2 * Math.PI)) - Math.PI) * 180 / Math.PI
    return {
        bail, grindHit, gap: c.gapDone,
        land: landHdg !== null, vyDown, swing,
        letters: Object.keys(c.letters).length - l0,
        pts: c.score - score0,
        disp: Math.hypot(c.x - sx, c.z - sz),
        ticks, burn,
    }
}

// Honesty of the value law: letters gate the +2500 S-K-A-T-E goal AND the
// +10000 win, so a letter seen in a rollout is worth its marginal share of
// that future — (2500 + 10000)/5 + its own 50 = 2550 — plus the honest
// uncertainty the horizon cannot see (will the crawl-back ever earn it?).
// Slice 31 re-ground 400 → 3000: loosening the bleed made the gap decision
// weigh a deep Revert chain (+2450 bank) against a letter, and at 400 the
// chain won — the searcher dropped letter A for a bigger trick and the run
// could never win. A letter's true share outranks chain variance.
export const LETTER_FUTURE = 3000
// Soft landings cost future ticks (#3941 slice 31): a board that touches down
// rotated away from the direction the rollout started pointing owes the ticks
// it will spend swinging back — at the sim's own air-rotation rate (340°/s =
// 5.67°/tick). Tolerate 30° (normal carving arrives crooked); charge the rest
// at LAND_K pts per owed tick — landing badly breaks chains and pumping, so a
// owed tick costs more than a ridden one (the line earns ~16 pts/tick;
// measured: the seed-7 crash arrived at 172° — 25 owed ticks).
const SPIN_T = 340 / 60
export const SOFT_SWING = 30
const LAND_K = 40
export const landOwe = (r) => (r.land && r.swing > SOFT_SWING ? (r.swing - SOFT_SWING) / SPIN_T : 0)
const owe = landOwe
// Braked beyond the base costs the future it delays (#3941 slice 33): the
// carve is the board's brake (sim CARVE), and slice 33 halved it — steering
// is cheaper now, so the value law must SEE the scrub or the searcher would
// gamble on lines it can suddenly afford. burn = m/s the rollout steered away
// (rollout fact, the sim's own drag units); a candidate may brake up to the
// base line free — the no-trick rider pays that steering too — and owes the
// excess. Price derivation, measured this slice: 2.19 m/s of held carry cut
// the witness clock by 68 ticks (~31 t/m/s), and the line banks ~16 pts/tick
// — a held m/s is worth ~500 pts of future. The horizon already sees part of
// that through pts/disp; the law charges the half it truncates: SCRUB_K 250
// per excess m/s. Soft-owe's shape exactly: a cost the view clips, priced.
export const SCRUB_K = 250
// || 0 keeps facts without a burn (synthetic probes, older call sites) exact.
export const burnOwe = (r, base) => Math.max(0, (r.burn || 0) - (base ? base.burn || 0 : 0))
const value = (r, base) => r.pts + LETTER_FUTURE * r.letters + (r.grindHit ? 120 : 0) +
    1.5 * (r.disp - (base ? base.disp : 0)) - 0.05 * r.ticks - LAND_K * owe(r) -
    SCRUB_K * burnOwe(r, base)
export { value as searchValue }

// #10852 — LINE KEEP: the line's manual re-arms when it retires. The hand
// census (gcstall M4b) read the share at 41.4% against the clip's 55–60%
// band, and the probe said where the deficit lives: the share WHILE a chain
// is carried is already 79% — the run is diluted by cruise, because the
// thinker offers its manual exactly ONCE per run (mDone never re-arms) and
// every other trigger is a once-per-run flag too. The line's honest answer
// to "ask for the hands" is the one THPS-true combo verb the sim already
// has: the manual PAUSES the bank clock (#8789 CHAIN CARRY), so a manual
// IS combo maintenance — the chain carries through the trick and banks as
// one line. This law re-arms the manual offer when the line's manual
// schedule retires (completed OR cut short by a rail/stall), so the next
// landing asks again; the value law still gates every commit (a manual
// pays only when it beats the base line by the same +40 as every verb).
// Nothing here touches sim.js: the coast law, the chip's honesty and the
// planner's choreography are byte-untouched by construction — the law is
// the thinker's hands answering its own line.
const rearmManual = (bot) => {
    if (bot.mKind) { bot.mDone = false; bot.mKind = false }
}

/** One tick of the thinking bot. `s` is the RAW sim state (this drives and
 *  rolls the real sim), bot from makeSearchBot. */
export function searchPad(s, bot) {
    if (s.phase !== 'play') { bot.sched = null; bot.sc = 0; bot.wasAirLanded = false; return drive(s, bot) }
    if (s.grind || s.stall) { rearmManual(bot); bot.sched = null; bot.sc = 0 }
    if (bot.rc > 0) bot.rc--

    const landedEdge = bot.wasAir && !s.air && !s.grind
    bot.wasAir = s.air
    if (landedEdge) bot.wasAirLanded = true
    if (!s.air) bot.wasAirLanded = s.manualT > 0 && !s.manual ? bot.wasAirLanded : false

    // committed schedule: overlay its words on the live drive
    if (bot.sched && bot.sc < bot.sched.length) {
        const p = drive(s, bot)
        if (!s.grind && !s.stall) {
            const w = unpackIn(bot.sched[bot.sc++])
            p.a = p.a || w.a
            p.b = p.b || w.b
            p.down = p.down || w.down
            steerMerge(p, w)
        }
        if (bot.sc >= bot.sched.length) { bot.sched = null; bot.sc = 0; rearmManual(bot) }
        return p
    }

    const trig = candidates(s, bot)
    if (trig && bot.cool === 0 && bot.rc === 0) {
        bot.nSearch++
        let best = null
        const base = rollout(s, bot, [], trig.hz)
        if (!base.bail) {
            for (const words of trig.cands) {
                const r = rollout(s, bot, words, trig.hz)
                if (r.bail) continue
                if (trig.need === 'gap' && !r.gap) continue
                if (trig.need === 'grind' && !r.grindHit) continue
                const v = value(r, base)
                if (best === null || v > best.v + 1e-9) best = { v, words }
            }
            // Rollout proved the schedule from THIS pre-step state; execute
            // its first word now, not next tick. A one-tick skew between proof
            // and ride silently voided PROVEN AIR when slice 31 loosened the
            // bleed: the rollout popped from z=1.74 and cleared the trench,
            // the live pop a tick lower landed rolled-back short of it
            // (#3941 slice 31 — proof must BE the execution).
            if (best && best.v > value(base, base) + 40) {
                bot.sched = best.words
                bot.sc = 1
                bot.cool = 40
                bot.rc = 0
                bot.nCommit++
                if (trig.kind === 'gap') bot.gDone = true
                if (trig.kind === 'coping') bot.cDone = true
                if (trig.kind === 'rail') bot.rDone = true
                if (trig.kind === 'plant') bot.pDone = true
                if (trig.kind === 'plantb') bot.bpDone = true
                if (trig.kind === 'plantc') bot.bcDone = true
                if (trig.kind === 'manual') bot.mKind = true   // #10852 — the retired schedule re-arms the offer
                if (bot.sched.length <= 1) bot.sched = null
                const p = drive(s, bot)
                if (!s.grind && !s.stall) {
                    const w = unpackIn(best.words[0])
                    p.a = p.a || w.a
                    p.b = p.b || w.b
                    p.down = p.down || w.down
                    steerMerge(p, w)
                }
                return p
            }
            bot.rc = 4   // nothing worth doing yet — re-think in 4 ticks
        } else {
            bot.rc = 4
        }
    }
    return drive(s, bot)
}
