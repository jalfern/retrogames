// GRIND CITY — the autopilot. It drives the attract mode and is the witness
// grindcheck grades: seed + this rule-set ⇒ every goal inside 2:00.
// Rule-based over the sim's JSON state; emits one pad per tick.

import { GAP_LIP, LETTERS } from './park.js'

// #3941 slice 60 — the autopilot's letter anchors follow the park's letter
// table. The waypoints aim AT or a short steering offset BEFORE a letter
// (the pickup radius is 1.5 m, so the offset is where the line starts
// homing); deriving them from LETTERS means re-timing a letter is a
// one-table edit the driven lines follow automatically — the drift between
// park fixtures and autopilot literals is structurally gone. Values are
// byte-identical to the old literals: pins stand.
const LIT = (k) => LETTERS.find((l) => l.k === k)

export const WP = [
    { x: 5, z: -16, r: 3.0 },      // bottom of the drop-in (speed!)
    { x: 4, z: -4.5, r: 2.0 },     // gap-lane aim (#3941 slice 60: K rides the lip ahead, not the lane)
    { x: GAP_LIP.x, z: GAP_LIP.z, r: 1.5 },  // kicker lip — launch (#3941 slice 57: one exported point; slice 60: K sits here)
    { x: LIT('A').x, z: LIT('A').z - 0.5, r: 2.6 },  // letter A's arm, past the trench (slice 60: derived)
    { x: -25, z: 4, r: 3.5 },      // halfpipe mouth
    { x: -44, z: 0, r: 2.4 },      // far coping — air time
    { x: -25, z: -2, r: 3.0 },     // exit the pipe east
    { x: -9, z: -2, r: 1.9 },      // diagonal rail — boardslide
    { x: -2, z: 12, r: 5.0 },      // cruise south
    { x: -2, z: 16, r: 7.0 },      // coast
]

// Attract variety (#3233 item 4): the line is fixed, but its STYLE rotates per
// attract loop so long idles don't loop one choreography. v = 0 is the classic
// witness line — byte-identical to before (grindcheck grades exactly this bot).
// v = 1 FLIPS the trench gap: the 57-tick gap air clears the 300° bail floor
// with ~35 ticks spare; the press waits for a true B rising edge in the air
// (the pump holds B up the kicker face, so a naive press never edges).
// v = 2 rides a MANUAL after the gap landing — the classic line never arms one
// (the gap choreography blocks it); manuals can't bail, and the chip shows it.
// Showcase only — the graded win line, letters and every bail law are untouched.
// v = 4 is the RAIL loop (#4080 slice 15) — see WP_RAIL: it rides the plaza
// rail with a feeble hold, so the grind is demonstrated for real.
// v = 7 is the HEEL loop (#5018): it plants the plaza→pipe mound's wall — the
// sim's plant law takes the climb and buys the height with the ride, leaving
// ~4 m/s in the air, under the flip's 5 m/s Heelflip law — no brake, no crouch
// key, the route's own wall pays for it. (#8520 moved the seat: momentum's
// hotter feed bottoms the old crest pop at 5.27 m/s, still above the law.) The
// press is steer-free and waits the landing grace; B is free for a true rising
// edge on the first airborne tick. The showcase banks the heel flick it shows
// (slice 119).
// v = 10 is the BIG loop (#3941 slice 129, RESTORED by #7850, re-aimed by
// #8322): v0's drain aimed into the gap lane's EAST shoulder (WP_AIR), the
// lip pop at the CLASSIC gate 10 — the straighter line carries ~9.0 m/s into
// the ollie, so the landing pays Big Air (rise 1.32) and shouts it
// UNACCOMPANIED. The tier rides SOLO on the straighter lane, no combo to
// compete with; v10's signature is the solo tier, not centimetres over v0
// (the gap itself rides 1.32 now — the stall-speed feed lifted the classic
// line two quantization steps into the band).
// v = 11 is the RUNG loop (#3941 slice 131): the manual showcase with its
// thumb ON the ladder — v2's drain, but steer held while the tail is down, so
// the sim's ground ladder (slice 38) extends ask-by-ask to its 720° ceiling and
// the release banks Manual720 — the rung voice the keys leg proved but no
// attract loop had ever demoed.
// v = 12 is the DARE loop (#3941 slice 152): the hunt line — the one style that
// rides the park's most expensive steel ON PURPOSE. It turns east at the spawn
// crest, presses the deck gate, bites the deck-edge coping on the ollie's
// descent, holds the meter in the loud band (tell 45–58, never near the wash)
// and lets the dwell simmer to its cap — then pops off the coping's end and
// lands clean to cash the dare the wire spoke (288–336 measured, seed-invariant
// press and latch). See the slice-152 block in botInner and WP_DARE's ride-out.
export function makeBot(v = 0) {
    return { i: 0, seq: -1, gseq: 0, rpulse: 0, cool: 0, m: 0, wasAir: false, wasGrind: false, v, bWas: false, flipF: false, gb: 0, gb2: -1, rFired: false, hFired: false, hpulse: 0, hFlip: false, pF: false, pT: 0, rungDone: false, dareFired: false, dareDone: false, barP: 0 }
}

// #3941 slice 129 — THE BIG route (RESTORED by #7850), re-aimed by #8322:
// v0's drain with the drop-in aimed into the gap lane's EAST shoulder
// instead of at the plaza edge it later curves to. The straighter line
// carries more speed into the kicker lip than v0's curving drain — the
// classic press (gate 10, see botInner) measures ~9.0 m/s into the ollie —
// and that samples the apex INSIDE the band: rise 1.32 at the shipped aim
// (4.8), the Big Air band, riding SOLO. The stall-speed feed (ROLL 0.012,
// PUSH_GAIN 1.5) moved the lane's quantization: the west shoulder
// (4.30–4.50) pays 1.31, the east shoulder (4.75–5.00) pays 1.32, and the
// middle (4.55–4.70) reads below the band floor — the shipped press at the
// old aim 4.6 rides a dead pop (the arc lands one tick after it leaves).
// 4.8 sits inside the east shoulder, clear of the dead zone. Legs 1–9 are WP
// verbatim, so every letter, the trench, the pipe and the far-coping pop ride
// exactly where v0 rides them; only leg 0 moved.
// v0–v9 never read this table: pins hold.
export const WP_AIR = [{ x: 4.8, z: -16, r: 3.0 }].concat(WP.slice(1))

// #4080 slice 15 — the RAIL route fixes the dead-rail finding: on WP the win
// is the last letter, and the pipe-exit letter sits ~30 ticks BEFORE the rail
// pop gate can open — so no pinned attract line ever latched. WP_RAIL
// keeps the same start but dives south of it to the plaza rail's line: the latch
// corridor (±0.6 m) passes 2.4+ m clear of the letter, the feeble slide is the
// demo, and the exit letter (E since the #3941 slice 59 relabel) becomes the
// post-grind letter — S-K-A-T-E closes AFTER the rail
// (~530 ticks later, the clock was never the constraint). v0–v3 keep WP exactly
// as they are: the witness/searched pins and the finding itself stay untouched.
export const WP_RAIL = WP.slice(0, 7).concat([
    { x: -9, z: 0.1, r: 1.0 },   // pop zone — #8520 re-ground: the hotter pipe-exit feed froze the old (−12.8,−4.2) seat's deadband at 307°, perpendicular to the rail (along −0.17 vs the 1.6 floor); (−9,−1) re-aims it to 327.4° — measured latching, seed-invariant byte-identical. #9575 FLAT COAST re-ground: the quiet board's brake excursion (the coast holds the leg, so the >7.6 carve runs longer and settles the heading at 323°) put the crossing's along at 1.59 — 0.01 under the 1.6 floor, no seed latched; the seat moves north to (−9,0.1), settling the approach at 325.2° — along 1.85, the fall bites d0.51/dy0.00, grind 128t against the 120 floor, Feeble commits, seed-invariant byte-identical across 3/5/7/11/42
    { x: LIT('E').x, z: LIT('E').z, r: 1.9 },  // letter E — the post-grind letter (slice 60: derived)
    { x: -2, z: 12, r: 5.0 },       // cruise tail
])

// #3941 slice 24 — the SPOT route rides the stair spot line so the attract
// teaches the sentence for real (slice 21 shipped SPOT LINE +600; its honest
// residual was "the bot doesn't know the spot exists yet"). Three facts drive
// the shape: (1) the drop-in is the park's only big speed source, and a rail
// crossing wants a shallow angle to carry vt — so the Trench gap and the
// kicker run FIRST; (2) letter E at 26 m down a 2.2 m/s flat crawl is out
// of reach — at the speed floor the steering authority cannot correct a 2°
// error before x gets there, and the crawl drifts ~2 m past the letter; the
// pipe run is the park's only fast line through it, so it closes the run
// (#3941 slice 59 relabel: the closing letter is E, the deep floor letter
// is T — the drain order spells the word); the classic pipe exit passes
// within 1 m of letter E, so both closing letters
// ride it: the post-demo crawl (no precision needed — just the mouth) dives
// in, the far-wall U-turn banks letter T off the floor, and the exit sprints
// east through E — the win fires AFTER the sentence at whatever letter is
// last, slice 15's ordering trick at full park scale.
// Indices 0–6 mirror WP exactly, so the gap and kicker gates fire unchanged;
// v0–v4 never read this table: the pins and every law hold.
export const WP_SPOT = [
    { x: 5, z: -16, r: 3.0 },       // bottom of the drop-in (speed!)
    { x: 4, z: -4.5, r: 2.0 },      // gap-lane aim (slice 60: K rides the lip ahead)
    { x: GAP_LIP.x, z: GAP_LIP.z, r: 1.5 },   // kicker lip — launch the gap (~8 m/s; slice 60: K sits here)
    { x: LIT('A').x, z: LIT('A').z - 0.5, r: 2.6 },  // letter A's arm, past the trench (slice 60: derived)
    { x: 14, z: 9, r: 5.0 },         // eastbound after the landing — #8520: r 3.0 → 5.0, the capture geometry at the 6.5+ m/s floor (turn radius v/TURN ≈ 2.8–3.3 at the approach band; the old 3.0 orbited)
    { x: 19, z: 4.2, r: 1.6 },     // turn SW at the far plaza
    { x: 20.5, z: 2.6, r: 1.3 },    // pop zone — ollie SW onto the rail's line
    { x: -25, z: 1.5, r: 3.0 },     // crawl west to the pipe mouth (no letters on it)
    { x: LIT('T').x, z: LIT('T').z, r: 1.2 },  // letter T — the pipe floor, off the U-turn (slice 60: derived)
    { x: -25, z: -2, r: 3.0 },      // exit east — letter E lies on the run-out
    // #3941 slice 33 — the exit waypoint moves ONTO the letter: with the
    // released carve the eastbound run-out holds its line farther south and
    // the old (-25,-2)→cruise aim sweeps past E's arm. Re-tuned for the
    // momentum the line now keeps, so the closing letter rides the run-out
    // again — the same route intent, re-grounded on the new physics.
    { x: LIT('E').x - 0.5, z: LIT('E').z, r: 1.4 },  // letter E's arm — aim through the closing letter (slice 60: derived)
    { x: -2, z: 12, r: 5.0 },       // cruise tail (the win usually fires at E first)
]

// #3941 slice 78 / #4583 stage A — the RIM route rides the one ground no
// driven line ever touches (slice 62's measurement): the far COPING crest and
// the exit run-out FLATS, both GROUNDED. Shape: legs 0–3 mirror WP (the drain
// banks S/K/A on the shared crossings — K on the lip-approach ticks, A/K on
// the gap landing); then the pipe dive is held deep with NO far-coping ollie
// (the v0 seq gate refuses v6 — the showcase is the climb itself): the pump
// law (B on slope > 0.18, the same line every loop rides) pays the 2.8 m wall
// the ollie used to borrow air for, and the board rolls OVER the coping onto
// the backside strip (x ≤ −45 — park-flat, open at both pipe ends), rides the
// rim's length south, swings east across the open end, re-dives to the floor
// (banking T/FLOOR on the cross) and crests the near wall onto the run-out
// flats — E banks there like on every lease, so the word closes on the park's
// slowest ground with the win following the drain. If the crest comes up
// short the bot is stuck on nothing: waypoint 6 stays unreached, the board
// rolls back to the floor and the held pump lifts the next send higher —
// real bowl physics, self-correcting, bail-free (slide-back is not a bail).
// v0–v5 never read this table: the pins and every prior law hold by
// construction — this slice moves no letter, no waypoint, no constant.
export const WP_RIM = WP.slice(0, 4).concat([
    { x: -25, z: 4, r: 3.0 },        // halfpipe mouth — the classic dive
    { x: -44.0, z: -4.0, r: 2.0 },   // far wall, deep — pump the climb, no ollie
    { x: -45.7, z: -9.0, r: 1.0 },   // THE CREST — over the far coping, grounded
    { x: -45.5, z: -16.5, r: 1.6 },  // the rim run — coping's length, backside plaza
    { x: -41.0, z: -13.0, r: 2.2 },  // swing NE off the pipe's far end
    { x: LIT('T').x, z: LIT('T').z + 0.5, r: 1.7 }, // floor cross — the T arm, banks T / the FLOOR letter (slice 60: derived)
    { x: -25, z: -2, r: 3.0 },       // crest the near wall — exit to the run-out flats
    { x: LIT('E').x, z: LIT('E').z, r: 1.6 },  // letter E on the flats — the closer
    { x: -2, z: 12, r: 5.0 },        // cruise tail
])

// #3941 slice 126 — the SPIN route: the attract's answer to slice 37's
// hold-to-spin hint ("HOLD ◀/▶ THROUGH A SPIN — BIG AIRS COMMIT 360s"), which
// no bot had ever performed (slice 3's recorded zero — their steer always
// pointed at the next waypoint, never down one spin). The detour slots IN the
// classic line, not after it: the win can fire the moment the last letter
// banks, so anything the demo owes the visitor must happen BEFORE the letters
// finish. Legs 0–3 mirror WP (drop-in → gap → letter A); leg 4 swings west
// across the north landing onto the quarterpipe's east-end nose — the band's
// 2 m fade from plaza to wall top (grade ~1.3 westbound at z ≈ 11) — and the
// sim's own WALL PLANT converts the slam into a vy the air can spend. Steer
// held RIGHT from the press through the first half-turn extends the ask
// 180→360 at the boundary (slice 37's law, not a new one); release at tick
// 55 — before the second boundary — freezes Spin 360, and the board lands the
// word whole on the wall's shoulder. Legs 6–11 are the classic pipe run, so
// T and E bank exactly where v0 banks them and the win rides the same drain;
// if the slam stalls short (no plant, crawl speed) the line abandons the spin
// and resumes honest — RIM's self-correcting doctrine, never a stuck bot.
// v0–v7 never read this table: the pins and every prior law hold.
export const WP_SPIN = WP.slice(0, 4).concat([
    { x: -4, z: 13.0, r: 1.6 },    // north landing — line up east of the QP nose at full height
    { x: -11, z: 13.0, r: 1.6 },   // the slam — westbound into the QP end-wall (plant fires here)
    { x: -25, z: 4.0, r: 3.5 },    // resume — pipe mouth (WP leg 4)
    { x: -44, z: 0.0, r: 2.4 },    // far coping (WP leg 5)
    { x: -25, z: -2.0, r: 3.0 },   // exit east (WP leg 6)
    { x: -9, z: -2.0, r: 1.9 },    // diagonal rail leg (WP leg 7)
    { x: -2, z: 12, r: 5.0 },      // cruise tail
    { x: -2, z: 16, r: 7.0 },      // coast
])

// #3941 slice 152 — the DARE route's ride-out. The hunt line itself is a GATE,
// not waypoints: the press lives at the spawn crest (the deck band under the
// coping), before any leg can be reached, so this table is only what the board
// does AFTER the dare cashes — a CLOSED plaza circuit: across the middle to
// the west plaza, south down the west corridor (x ≈ -8, flat to z = 8 where
// the quarterpipe face begins, 3.5+ m west of the trench lip), a gentle east
// arc onto the open south floor (the chord clears the drain's SW corner by
// ~1.5), east along the floor, and home north through the east corridor — the
// hinge at (17, 12) turns the board LEFT (north), so the corner-cut arc bulges
// EAST, away from the 13.5 lip, and the return chord runs x ≈ 15-17 past the
// stair face (15.5) and the ledge (15.7). Toured lap after lap until the
// loop's own clock (RUN_TIME) ends the ride. Rails never block the ground (the
// latch wants dy ≤ 0.52 (#8648 A) and the plaza lip stands 0.72 up), so the rail-line
// crossing is plain skate. Five legs, no letters, no speed-hungry face: the
// ride-out never promises a word the plaza cannot pay. v0–v11 never read this
// table: the pins and every prior law hold by construction.
export const WP_DARE = [
    { x: 10, z: -16, r: 3.5 },    // the plaza's middle — no rail, no trench
    { x: -8, z: -11, r: 4.0 },    // the west plaza, clear of K2 and the halfpipe
    { x: -8, z: 7, r: 4.0 },      // the west corridor's south end — flat, west of the lip
    { x: -4.5, z: 13, r: 2.5 },   // the south floor's west end — east of the QP fade
    { x: 17, z: 12, r: 3.5 },     // the east bank — the circuit's return hinge
]

const wrap = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a }

// #8921 — the hunt's own bytes, shared: v12's DARE approach and v13's COPING
// approach read the SAME gate — the deck gate's band is one law, not two
// copies. Pure pad logic over the state's JSON; the press returns true on the
// tick it fires (the caller owns the fired flag).
const huntPress = (st, pad) => {
    const h = ((st.heading % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)
    if (h > 1.396 && h < 2 * Math.PI - 1.396) pad.left = true
    if (st.speed < 4.5 && !st.air) pad.b = true
    if (!st.air && st.z >= -30.4 && st.z <= -30.0 && st.speed >= 2.5 && Math.cos(st.heading) >= 0.1) {
        pad.a = true
        pad.right = true
        return true
    }
    return false
}
// the tour walk — WP_DARE's closed circuit: steer to the leg, lap-reset on
// arrival, pump the hills and push the flats. v12's ride-out and v13's tail
// read the same walk (the circuit's non-freeze law rides both).
const tourPad = (st, bot, pad) => {
    if (bot.i < WP_DARE.length) {
        const w = WP_DARE[bot.i]
        if (Math.hypot(st.x - w.x, st.z - w.z) < w.r) { bot.i++; if (bot.i >= WP_DARE.length) bot.i = 0 }
        const err = wrap(Math.atan2(w.z - st.z, w.x - st.x) - st.heading)
        const s = Math.max(-1, Math.min(1, err * 2.6))
        if (s > 0.12) pad.right = true
        if (s < -0.12) pad.left = true
    }
    if (st.slope > 0.18 && st.speed < 10 && !st.air) pad.b = true
    if (Math.abs(st.slope) < 0.18 && st.speed < 5 && !st.air && !st.grinding) pad.b = true
    return pad
}

/** pad for one tick given the sim's JSON state */
export function botPad(st, bot) {
    const pad = botInner(st, bot)
    bot.bWas = pad.b   // the flip press needs its own B rising edge, and the
    return pad         // sim's bPrev isn't in stateOf — remember it on the bot
}

function botInner(st, bot) {
    const pad = { left: false, right: false, up: false, down: false, a: false, b: false }
    if (st.phase !== 'play') { bot.wasAir = st.air; return pad }

    // grinding: counter-balance only
    if (st.grinding) {
        // #3941 slice 152 — the DARE ride: hold the meter in the LOUD band.
        // [0.5, 0.65] keeps tell at 45–58 on the coping's lipPay 1.9 — always
        // ≥ TELL_WARN 40 (the dare keeps simmering every tick), never within a
        // board's width of the 1 that washes. The seeded drift is the steel's
        // own voice; the deadband answers it, the generic 0.12 band never would
        // (it pins the meter quiet at tell ≈ 11 — plaza money, not premium).
        if (bot.v === 12) {
            if (st.grindBal > 0.65) pad.left = true
            else if (st.grindBal < 0.5) pad.right = true
            // #8096 — the bar hunt's ride leg: barP 9 is the post-sweep state
            // (the gate's window just ended); the FIRST grind after it is the
            // bar's (the corridor holds no other steel), so the mark rides here
            // — the ride-out block never sees a grind tick (this branch returns
            // above it) and could not count the ride from the air alone.
            if (bot.barP === 9) bot.barP = 20
            // #8096 — THE HOP: the ride's own exit, chosen mid-rail at x ≥ 16.65
            // (the sim's grind-block aEdge — vy ≈ 4.14, heading locked east).
            // Measured why not the tip: the end pop lands the board at
            // ≈(20.9, 5.5) — flat, but 0.7 m from the bowl rim, and every
            // landing arms MANUAL_GRACE 0.22 s (a press inside it starts a
            // manual, never the ollie): by the grace's expiry the board has
            // rolled off the rim (drop-away launch at x 21.55, 12 ticks after
            // touchdown — measured). The hop's 3.3 m arc lands ≈20.0 on the
            // flat with the grace still walkable; the 16.65 threshold keeps the
            // descent east of tryLatch's tip guard (never bites past t 0.97 —
            // x 18.82), so the hop can never re-latch the bar it just left.
            if (bot.barP === 20 && st.x >= 16.65) {
                pad.a = true
                bot.barP = 21
            }
            bot.wasAir = false
            bot.wasGrind = true
            return pad
        }
        if (bot.v === 13) {
            // #8921 — THE COPING STREAM's ride leg: steer WITH the meter. The
            // DARE hold would simmer the ride to the coping's west end and tip
            // the board into the plaza; steering with the seeded drift washes
            // the board out on the drop-in's flat crest instead (measured seed
            // 7: washout at x 1.64, a 132-tick tumble, resume on the flat at
            // (1.64, 3.10, -29.50)) — the washout is the tail's trigger, and
            // the resume is where the tour picks the board up. The deadband
            // rides the first tick (bal 0 at the latch): the drift term moves
            // the meter off zero within one tick and the steer follows it.
            bot.copPhase = 2
            if (st.grindBal > 0.001) pad.right = true
            else if (st.grindBal < -0.001) pad.left = true
            bot.wasAir = false
            bot.wasGrind = true
            return pad
        }
        if (st.grindBal > 0.12) pad.left = true
        if (st.grindBal < -0.12) pad.right = true
        // #4080 slice 15 — the RAIL loop signs the feeble: hold B ~0.45 s on
        // the latch (the sim's commit floor is 0.30 s), then release and let
        // the slide run out. The grab damps the balance drift — steady hold.
        // #3941 slice 25 — the SPOT loop signs its own lip verb: the stair
        // ride travels west (travel −1), so the same hold reads CROOKED.
        if ((bot.v === 4 || bot.v === 5) && bot.gb < 27) { pad.b = true; bot.gb++ }
        bot.wasAir = false
        bot.wasGrind = true
        return pad
    }
    if (bot.wasGrind && !st.grinding) { bot.wasGrind = false; if (bot.v === 5) { if (bot.i === 6) bot.i = 7 } else if (bot.i === 7) bot.i = 8 }

    // #3941 slice 152 — THE DARE LOOP: HUNT seeks premium steel. Every other
    // style demos a verb on whatever rail the line happens to cross; this line
    // rides the park's most expensive steel — the deck-edge coping (lipPay 1.9,
    // the tall rail over the drop-in's crest) — ON PURPOSE. The shape, measured
    // seed-invariant on 1/7/42/3/5/11/101/999: from the spawn heading the bot
    // settles north-ish (the turn gate's 80°) and pushes to speed; the deck gate
    // (z ∈ [-30.4, -30.0], cos ≥ 0.1 keeping the press north-ish) presses the
    // ollie ONE tick WITH RIGHT riding the pop tick — the sim's own 180° sweep
    // (spin = steer·180, the heading turning 340°/s through the air): the flight
    // is an arc of radius ≈ v/ω ≈ 1.1 m that carries the board back onto the
    // coping's line and bites it on the sweep's DESCENT (the sim's own latch:
    // |d| ≤ 0.6 m, the lip's 0.72 m downward reach, vy ≤ 0.6, along ≥ 1.6) at
    // t ≈ 0.43 — a Boardslide (ang 60°) at the measured 3.07 m/s crawl (|along|
    // × STEEL_COPING — above the 2.2 floor). The #8520 momentum move broke the
    // old straight flight: the 6.5 cruise floor carried the board past the line
    // before the descent, and the hunt never bit — the sweep IS the fix. The
    // grind branch above holds the meter loud; the ride runs the coping's length
    // WEST (12.1 m — 237 ticks: dareSizzle cooks to its +100 cap with room to
    // spare on every seed), rolls off the west end, falls to the flat plaza, and
    // land() pays the dare the wire spoke through the air (read = commit): peak
    // × DARE_GAIN + the capped simmer, measured 288–336 — the press and the
    // latch byte-identical on every seed, only the steel's seeded drift moving
    // the peak inside the band. A missed pop resumes honest (RIM doctrine —
    // never a stuck bot, never a promised dare that was not banked); the tail is
    // WP_DARE's plaza cruise until the loop's clock ends the ride. Self-contained:
    // the block returns before the manual arm, the gap/rail/U-turn gates and the
    // waypoint steer, so no other style's choreography reads one byte of it —
    // v0–v11 pins hold by construction.
    if (bot.v === 12) {
        bot.wasAir = st.air
        if (bot.dareDone) {
            // the ride-out: tour the CLOSED plaza circuit (WP_DARE — no rail, no
            // trench). Arrival at the last waypoint (the east bank) resets the
            // table to leg 0 — laps repeat until the loop's own clock ends the
            // ride, so the board never coasts straight into a wall and freezes.
            // #8096 (squad slice 2/4, lane mini) — THE BAR HUNT: the return chord
            // crosses the bar's line on the GROUND (measured seed 1: t 1232,
            // x 15.56, z 5.54 — and at heading ≈ -103° the steel's along-share
            // is |along| ≈ 1.46, under the latch's 1.6 floor, so the crossing
            // alone can never bite: the latch wants the rider AIR, vy ≤ 0.6,
            // inside the bar top's 0.72 ± 0.52 window (#8648 A), AND moving along the
            // steel). The air has NO steer — the heading only turns through the
            // pop's own airTrick spin (steer·180 at 340°/s ≈ 5.7° per tick, set
            // at the press) — so the gate pops ONE per ride WHERE THE CHORD
            // CROSSES THE BAR'S OWN LINE (the window straddles it: z 5.4-5.6,
            // the return leg's own corridor, x 14.5-16.5) holding RIGHT, and
            // reads the heading WRAPPED (#8520: the tour's laps leave the raw
            // integrator at -462°, and the gate's southwest ask is a wrapped
            // quantity — the chord's own ≈ -103°). The #8520 momentum move
            // re-drew this shot: the 6.5 cruise floor made the approach ≈1.5×
            // the old one, and the old pop-from-south window (z 5.5-6.2) now
            // bites at x 17.75 on a 3.22 crawl — the hop's arc lands 20.38 and
            // the grace walk (the floor's own 6.5) ends at 21.78, PAST the bowl
            // rim's drop-away at 21.53: the flip press fires in mid-air, pays
            // no pop, and the board falls into the bowl (measured: (25.95,
            // 5.50), y -2.38). Popping ON the line is the fix: the sweep carries
            // the board NORTH of the line and back, and the latch catches it on
            // the RETURN at the deep angle — measured seed-invariant on 1/7/42,
            // byte-identical: bite at x 17.65 (d 0.54, the catch window's north
            // edge) as a Boardslide riding EAST at the 2.695 m/s crawl (|along|
            // × the bar's coping — above the 2.2 floor), travel +1, and the
            // bite pays +3 (the sweep's completed Spin, the Boardslide commit,
            // and the bar's EXTRA). WHY THE RIDE IS EAST, measured: the bar sits
            // between two holes — the trench (x -3..13, z 4..10.5, floor -2.2)
            // hugs its WEST end and the secret bowl (center 26,6 r 4.5) the
            // EAST — and every exit from a rail keeps the heading locked to the
            // rail axis (the end pop and the chosen hop both fly ballistic, no
            // airTrick to steer). A WEST exit therefore lands in the trench at
            // best (tip pop from x 13: ≈(11.5, 5.5), overVoid and a crawl — the
            // slice-152 tour's holes and floor legs both die); an EAST tip pop
            // lands flat but inside the bowl's reach, where at the cruise floor
            // the board cannot turn the ≈90° before the drop-away launch carries
            // it over the rim into the drain. So the ride east ends in THE HOP +
            // GRACE + LANDING FLIP below: the hop is the latch tick's own choice
            // (the bite lands east of the 16.65 threshold), the crawl's arc
            // lands flat at ≈(19.76, 5.5), the 13-tick grace walk ends at
            // ≈21.17 — 0.36 m of flat WEST of the drop-away — and the ollie flip
            // puts the board on the flat SOUTH FLOOR (z ≥ 6.5 east of the
            // trench's fade, west of the bowl — all 0.0) heading west at the
            // floor's 6.5 m/s, and the waypoint steer takes it from there. One
            // detour per ride, the lap law and every dare pin stand by
            // construction (press 12, latch 40, cash 329 all land BEFORE
            // dareDone; the gate reads no waypoint table and opens no new v12
            // site).
            if (bot.barP === 0 && !st.air && !st.grinding &&
                st.z >= 5.4 && st.z <= 5.6 && st.x >= 14.5 && st.x <= 16.5 &&
                wrap(st.heading) < -1.4 && wrap(st.heading) > -2.3) {
                bot.barP = 1
            }
            if (bot.barP > 0 && bot.barP <= 8) {
                if (bot.barP === 1) pad.a = true   // the pop — one tick, the sim's own aEdge; the held RIGHT rides the pop's 180° sweep through east
                pad.right = true                   // the sweep is the steer — hold it through the flight's rise
                bot.barP++
                return pad
            }
            // #8096 — THE HOP + MANUAL RIDE-OUT + LANDING FLIP. The ride's
            // exit is the hop the grind branch chose at x ≥ 16.65 (the law
            // lives there) — #8520 re-ground: the deep-angle bite lands east
            // of the threshold (17.65), so the hop is the latch tick's own
            // choice: its arc lands ≈(19.83, 5.5) on the hop's own 2.70 crawl
            // — flat, but every landing arms MANUAL_GRACE, and #9490 widened
            // it to the ~20-frame THPS1 buffer (0.34 s), so a press inside the
            // window starts a manual, never the ollie (measured: the
            // landing-tick press paid a one-tick manual and the board rolled
            // off the rim unpopped). So the grace is CRAWLED out on the manual
            // itself — the press arms at the walk's first tick, and the floor
            // law refuses mid-manual (!s.manual, #8220's law): the board
            // crawls at 2.5-2.7 m/s, the 22 ticks to the press covering 0.94 m
            // where the floor's 6.5 would cover 2.38 m and roll off the cliff
            // (the old neutral walk's whole failure). The crawl saves the rim
            // at ANY curve (measured clearance 0.73-0.84 m across curve
            // amounts 0-20) — the curve is 8 ticks (22-29) north off the rim's
            // line and only tunes the flip's landing: the press fires at
            // (20.77, 5.32), 0.78 m WEST of the drop-away, grounded. Release
            // at 42 (the manual pays and ends — t never reaches 0.35, no spin
            // commits), press at 43 (aEdge, window spent, deck flat) — the
            // ollie pops the 180° sweep: RIGHT is held ONE tick only, so
            // hold-to-spin dies before the rot-180 boundary — the target
            // freezes at 180, no 360 extension — and the spin completes, never
            // a short-rotation bail (measured: zero bails on every seed). The
            // crawl's tighter arc (radius v/ω ≈ 0.42
            // at the 2.5 crawl vs 1.1 at the floor's 6.5) stays wholly west of
            // the rim's drop-away and lands on the south floor at ≈(19.03,
            // 7.84) heading west at 6.5 m/s (measured hdg 170.2° — 9.8° off
            // west, inside the fence's 28° window) — 2.5 m west of the rim, 6 m
            // east of the trench, 73 ticks after the hop landing. barP: 20 the
            // ride (grind branch), 21 the hop flight, 22-41 the ride-out (A
            // held; LEFT 22-29), 42 the release, 43 the press, 44-89 the
            // flight window (the landing at dt 73 falls past the window's own
            // end — the shared tour walk rides the last ticks; the gate reads
            // barP 0, so nothing re-arms — one detour per ride).
            if (bot.barP === 21 && !st.air && !st.grinding) {
                bot.barP = 22
            }
            if (bot.barP >= 22 && bot.barP <= 41) {
                pad.a = true      // the manual ride-out — the floor law refuses mid-manual (!s.manual): the crawl
                if (bot.barP >= 22 && bot.barP <= 29) pad.left = true   // the curve — 8 ticks north off the rim's line
                bot.barP++
                return pad
            }
            if (bot.barP === 42) {
                // release: the manual pays and ends (!a); no spin (t never > 0.35)
                bot.barP = 43
                return pad
            }
            if (bot.barP === 43) {
                pad.a = true      // the ollie — aEdge, window spent, deck flat
                pad.right = true  // the sweep's steer — ONE tick: the hold dies before the rot-180 boundary
                bot.barP = 44
                return pad
            }
            if (bot.barP >= 44 && bot.barP < 90) {
                if (!st.air && !st.grinding && bot.barP >= 45) bot.barP = 90
                else bot.barP++
                return pad
            }
            // the ride-out: the shared tour walk — WP_DARE's closed circuit
            // (#8921: the same walk v13's tail reads; the lap law and the
            // circuit's non-freeze ride both).
            return tourPad(st, bot, pad)
        }
        if (!bot.dareFired) {
            // the approach — the hunt's own bytes (the turn gate's 80° off the
            // spawn, the 4.5 push floor, the deck gate's band and cos guard):
            // ONE law in the shared huntPress (#8921 — the gate literal stands
            // exactly once in the file; v13's phase 0 reads it too). The press
            // carries RIGHT — the pop's own 180° sweep (spin = steer·180, the
            // heading turning 340°/s through the air): the flight is an arc of
            // radius ≈ v/ω ≈ 1.1 m that carries the board back onto the
            // coping's line and bites it on the sweep's DESCENT. The #8520
            // momentum move broke the old straight flight — the 6.5 cruise
            // floor carried the board past the line while it still rose, and
            // the hunt never bit; the sweep IS the fix. The cos guard keeps
            // the press honest: the heading north-ish, never a parallel slide.
            if (huntPress(st, pad)) bot.dareFired = true
            return pad
        }
        // fired: the grind branch above rides the meter; here only the waits —
        // the mount air (before the latch) and the end-pop air (after it) hold
        // the line still, and the first grounded tick after either is the ride's
        // end: the dare cashed on the landing, or the miss resumes honest.
        if (!st.air) bot.dareDone = true
        return pad
    }

    // #8921 — THE COPING STREAM (v13): the DARE hunt's own press, paid as the
    // lip verb it always was. The approach and the deck-gate press are v12's
    // byte (settle north-ish off the spawn, push to speed, press ONE tick with
    // RIGHT riding the pop — the sim's own 180° sweep carries the board back
    // onto the coping's line and bites it on the descent); the difference is
    // the wire: UP rides from the press's second tick through the mount air,
    // so the bite fork reads the angle + UP and pays SMITH (#8901's 135) where
    // the bare sweep pays the Boardslide. The ride leg then steers WITH the
    // meter (the grind branch's v13 clause) — the drift-assisted washout is
    // the tail's trigger: the board tumbles down the drop-in and resumes on
    // the flat crest, and WP_DARE's closed plaza circuit rides the board out
    // (the same table and steer v12's ride-out proved never freezes).
    // Self-contained: the block returns before the manual arm, the gap/rail/
    // U-turn gates and every other style's choreography — v0–v12 pins hold by
    // construction, and STYLE_N stays 13, so the attract rotation never sees
    // this variant and the win lines (makeBot()'s v0) never read it. The
    // slice's second verb — CROOKED on a second lip — is the honest gap: every
    // cross-lip chain measures ≥ 400 ticks against the 330-tick mark window,
    // and the same-lip re-press's mechanisms each carry a measured or
    // code-derived blocker (the PR's table; #8351 owns GRIND CITY's second
    // round).
    if (bot.v === 13) {
        bot.wasAir = st.air
        if (bot.copPhase === undefined) { bot.copPhase = 0; bot.copSince = 0 }
        if (bot.copPhase === 0) {
            // the approach — the hunt's own bytes, v12's byte for byte (the
            // shared huntPress: the gate literal stands exactly once in the
            // file, and the stream rides the same press law the dare does)
            if (huntPress(st, pad)) bot.copPhase = 1
            return pad
        }
        if (bot.copPhase === 1) {
            // the mount air: the injection. The press tick itself stays
            // byte-identical to the bare sweep's pop (UP starts the NEXT
            // tick); held through the flight, the latch tick's fork reads it.
            // The grind branch owns the ride from the latch tick on.
            bot.copSince++
            if (bot.copSince > 70 && !st.air) { bot.copPhase = 3; return pad }   // a missed pop resumes honest (RIM doctrine)
            pad.up = bot.copSince >= 2
            return pad
        }
        if (bot.copPhase === 2) {
            // the washout's tumble owns the wire (botInner's phase guard idles
            // it); the first grounded tick after the resume opens the tour.
            bot.copPhase = 3
        }
        // the ride-out: the shared tour walk — WP_DARE's closed circuit, the
        // same non-freeze law v12's ride-out rides (laps repeat until the
        // stream's own clock ends the ride).
        return tourPad(st, bot, pad)
    }

    // manual timing: arm on landing, press in the grace window, hold, release.
    // #7800 momentum re-ground — the gate now SAYS who arms. The old blanket
    // branch (cool===0 && gseq===0 && seq<0 for every loop) was load-bearing
    // in exactly two places: v5's SPOT sentence (grind → land → MANUAL is
    // the sim's own payout condition, sim.js spot:line — v5 keeps those
    // conditions byte-exact, measured identical to the old feed) and luck
    // everywhere else. The luck was the bug: the faster pipe pass landed the
    // witness after the gap cooldown expired and it manuals at t420 — a
    // 35-tick stall down to 1.9 m/s on the flagship line, against the whole
    // point of the slice. The showcases (v2, v11) arm on cool===0 alone;
    // v5 arms on its sentence conditions; NOBODY else does — the witness
    // (and every other loop) never manuals (slice-13/130/131 honesty).
    const gate = bot.v === 2 || bot.v === 11 ? bot.cool === 0 : bot.v === 5 ? bot.cool === 0 && bot.gseq === 0 && bot.seq < 0 : false
    if (bot.wasAir && !st.air && bot.m === 0 && gate) bot.m = 90
    bot.wasAir = st.air
    if (bot.m > 0) {
        bot.m--
        if (bot.m >= 55) pad.a = true    // press at 89 (edge), hold to 55
    }
    // #3941 slice 33 — ride the manual out: at slice 31's carry the waypoint
    // correction landing inside v2's gap-landing manual spun a Manual180, and
    // the reversed heading no longer recovers before the far wall (the turn
    // radius grows with the speed the released carve keeps). While the board
    // is on its tail the loop holds its line — spin-free manuals; the variety
    // law still sees its Manual, and v0/v1 keep their byte-stable choreography.
    if (bot.v === 2 && st.manual) { bot.wasAir = st.air; return pad }
    // #3941 slice 131 — the RUNG loop: the steer-armed manual. v2 rides the
    // plain bank (slice-33 doctrine keeps its line spin-free); this line asks
    // the ladder the player asks with a thumb — steer held while the tail is
    // down — and banks the rung the chip is naming. stateOf's live manualName
    // is the release tell: when it reads MANUAL 720 the ladder has CLAMPED at
    // the ceiling (|rot| === |target| === 720), so releasing A here pays exactly
    // the rung demonstrated — read = commit, the page shouts no rung the
    // ladder never turned. cool=0 gates the arm exactly like v2 (slice-130's
    // showcase gate); the held A never re-edges (a single press, no ollie).
    // #3941 slice 134 — THE TIGHTER LINE: the thumb goes LEFT. The as-built
    // right carve drew its ~1.2 m donut INTO the north quarterpipe (exit hdg
    // ≡ entry + ~70°): the board came off the wall dead at (5.5, 4.6), crawled
    // at walking pace ~250 ticks and won t=1582, ~550 behind the classic
    // drain — the honest gap slice 131 named. The drain lies WEST-SOUTHWEST
    // (WP leg 4, the pipe mouth at −25, 4), so carve the circle toward it:
    // the left ladder turns the SAME rung (the sim names half-turns by
    // magnitude — Manual720 banks identically, ALONE, at the SAME tick 461),
    // the exit heading drifts ~70° the way leg 4 needs, and the line flows
    // off the plaza into the pipe without ever meeting the wall. Win
    // t=1582 → t=1275 (−307): the mound-tail Manual is gone with the dead
    // landing it rode, so the loop banks exactly the rung it promises (v2
    // still shouts the plain MANUAL every twelfth loop). One rung, one
    // direction, one shout — the demo tightened by turning the way the board
    // was already leaving.
    if (bot.v === 11 && st.manual) {
        if (bot.rungDone || st.manualName === 'MANUAL 720') {
            if (st.manualName === 'MANUAL 720') bot.rungDone = true   // one rung per loop — the demo, not a sprinkler
            bot.wasAir = st.air; return pad                            // release: pays Manual720 next tick
        }
        pad.a = true
        pad.left = true; pad.right = false
        bot.wasAir = st.air
        return pad
    }

    // far-coping air: big ollie + grab (no flip — the rising wall eats airtime)
    if (bot.seq >= 0) {
        bot.seq++
        if (bot.seq === 1) pad.a = true
        if (bot.seq >= 14 && bot.seq < 28) pad.a = true
        if (bot.seq >= 34) { bot.seq = -1; bot.cool = 40 }
    } else if (((bot.v !== 6 && bot.i === 5 && st.x <= -41.5) || (bot.v === 5 && bot.i === 9 && st.x <= -40)
        || ((bot.v === 8 || bot.v === 9) && bot.i === 7 && st.x <= -41.5)) && st.speed > 4 && !st.air) {
        bot.seq = 0
    }

    // gap line: pop at the lip, grab over the hole, release before landing;
    // v1 adds the FLIP — the pump holds B up the kicker face, so the press
    // waits for the first airborne tick that arrives with B released, giving a
    // real rising edge; the 57-tick gap air then clears the 300° bail floor.
    // #4307 — the FLIP loop holds B through the catch: the sim extends the
    // flip exactly once at 360° (cap ×2, the Double Flip) and clamps flat at
    // 720°, so the hold rides the first catch and releases at the 720 clamp
    // (turns === 2) — one bot-side press (the flipF latch, unchanged), the
    // landing stays un-pressed and never soft-pushed.
    if (bot.gseq > 0) {
        bot.gseq++
        if (bot.gseq === 1) pad.a = true
        if (bot.v === 1 && st.air && !bot.flipF && !bot.bWas) { pad.b = true; bot.flipF = true }
        else if (bot.v === 1 && st.air && bot.flipF && (st.airFlipTurns || 1) < 2) pad.b = true
        // #7850 — v10 rides the CLASSIC press again (gate 10). Momentum
        // inverted the razor: slice 129's one-tick-early pop (gate 9) was
        // measured to buy the tier on the old feed, but the hotter feed's
        // straighter WP_AIR aim now reads ≤1.29 on the early press across
        // the WHOLE aim lane (the paid plateau went EMPTY) while the SAME
        // pop one tick late reads 1.30, inside the band. The restored razor
        // is TWO ticks wide on the late side: deny the press one tick and
        // the climb absorbs it (still 1.30), deny two and it is a 1.29 fall
        // out of the band. The classic timing is the shipped press that
        // pays. #8322 re-ground moved the AIM, not the gate: the stall-speed
        // feed put the old aim 4.6 in the lane's dead zone (a dead pop), the
        // shipped aim is the east shoulder 4.8, and the late side is now a
        // CUSHION — deny the press one tick (1.31) or two (1.30) and the band
        // still pays at the shipped aim. See the WP_AIR header and the ladder
        // law in grindcheck.
        if (bot.gseq >= 10 && st.z < 8.2) pad.a = true
        if (bot.gseq > 70) { bot.gseq = 0; bot.flipF = false }
    } else if (bot.i === 2 && !st.air && st.z > 1.6 && st.z < 3.6 && st.speed > 4 && bot.seq < 0) {
        bot.gseq = 1
    }

    // rail entry: pop before the middle so the fall lands on the rail
    // (dead on v0–v3 since #4080's finding — the win fires ~30 ticks earlier;
    // v4 owns its own honest pop below, this line stays byte-stable for the pins)
    if (bot.v !== 4 && bot.i === 7 && bot.v !== 5 && !st.air && st.speed > 4 && Math.hypot(st.x - WP[7].x, st.z - WP[7].z) < 2.6 && bot.seq < 0 && bot.gseq === 0) {
        bot.rpulse = 2
    }
    // #8322 re-ground — the RAIL loop's entry brake (the slice-33 pattern, v4's
    // own). The hotter feed (ROLL 0.015→0.012, PUSH_GAIN 1.3→1.5) carries the
    // pipe-exit leg faster than the pop gate was tuned for; vt rides the approach
    // speed (|along|·RAIL_TOLL), so the extra speed both apexes the arc over the
    // latch band and shortens the ride out the rail. A real skater slashes across
    // the line before the commit — this brakes the leg back to the tuned approach,
    // west of the pop window so the heading re-settles into the deadband before
    // the press (the pop captures any held steer as a 180 spin — sim.js ollie
    // `spin: steer*180`). Measured: the leg bleeds 7.6+ down to ~7.2 m/s before
    // the pop — all five RAIL seeds latch at t≈1069 and grind 127 ticks (the
    // law's 120 floor), E@1641 after the rail end, win at 21730.
    if (bot.v === 4 && !st.air && !st.grinding && st.speed > 7.6 && st.x < -20 && st.x > -26) {
        pad.right = true
        bot.wasAir = st.air
        return pad
    }
    // #4080 slice 15 — the RAIL loop's pop onto the plaza rail. Fires on the
    // first ground tick of the pipe-exit leg once the rail's line (z = 0.8x +
    // 5.2) is 3.2–5.2 m ahead: the ollie's descent crosses the line ~45 ticks
    // later, mid-span and falling INSIDE the latch window (the sim's own
    // latch: |d| < 0.6 m, |y − 0.72| ≤ 0.52 m — #8648 A widened from 0.42,
    // vy ≤ 0.6, along-rail ≥ 1.6).
    // #8520 re-ground: the hotter pipe-exit feed carried the old 1.2–2.6 band
    // across the line 23 ticks after the pop — at the apex (dy 0.44, out under
    // the then ±0.42 window; the #8648 widening would carry the apex, but the
    // perpendicular heading — along −0.17, out of the 1.6 floor — still
    // rejected) and at a perpendicular heading (along −0.17, out). The deeper
    // band pops at
    // dl −5.19: the fall crosses at tick 45, y 0.51 (0.21 m of margin either
    // way in the window), along 2.11 — measured latching, seed-invariant
    // byte-identical across 3/5/7/11/42/101/999.
    // The manual timer clears at the pop: A held in the landing grace eats the
    // edge the ollie needs (the witness pop fired inside a dead window partly
    // for this reason). Single-shot — a missed pop resumes the route honest.
    if (bot.v === 4 && !bot.rFired && bot.i === 7 && !st.air && st.speed > 3.5 &&
        bot.seq < 0 && bot.gseq === 0 && Math.cos(st.heading) > 0.4 &&
        st.x < -9 && st.x > -16) {
        const dl = (0.8 * st.x - st.z + 5.2) / 1.2806   // signed, negative = approach side
        if (dl < -3.2 && dl > -5.2) { bot.rpulse = 2; bot.m = 0; bot.rFired = true }
    }
    // #3941 slice 24 — the SPOT loop's pop onto the `stair` rail. The
    // eastbound loop turns SW at the far plaza; this fires on the last ground
    // ticks of that turn so the ollie's descent meets the rail's line heading
    // SW — the sim's own latch (|d| ≤ 0.6 m, |y − 0.72| ≤ 0.52 m — #8648 A
    // widened from 0.42 so the faster pop's 1.19 m apex lands inside;
    // vy ≤ 0.6,
    // along-rail ≥ 1.6: at ~180° off the rail that is a full-speed
    // Boardslide) — travel −1 then rides back toward the rail's start, and
    // the end pop at (14.8, −0.6) points at 203°: letter A dead ahead. The
    // manual timer clears at the pop for the sentence's press off that pop.
    // Single-shot; a missed pop just resumes the route honest.
    if (bot.v === 5 && !bot.rFired && bot.i >= 6 && !st.air && st.speed > 2.8 &&
        bot.seq < 0 && bot.gseq === 0 && st.x > 17.5 && st.x < 22.5 && st.z > 1.0 && st.z < 2.35 &&
        Math.sin(st.heading) < 0.2) {
        bot.rpulse = 2; bot.m = 0; bot.rFired = true; bot.gb2 = 0
    }
    if (bot.rpulse > 0) { pad.a = true; bot.rpulse-- }
    // #3941 slice 25 — GRAB THE LATCH: the SPOT loop re-presses A in the
    // short pop air (the pop press is only 2 ticks, so this is a real rising
    // edge at ~0.1 s of air — past the sim's 0.05 s grab gate, well before
    // the fall meets the rail). The grab registers, the latch pays it — the
    // player sees the board grabbed all the way onto the stair rail.
    // Single-shot with the pop; a missed pop never grabs out of thin air.
    if (bot.v === 5 && bot.gb2 >= 0 && st.air && !st.grinding) {
        if (bot.gb2 >= 5 && bot.gb2 < 14) pad.a = true
        bot.gb2++
    }

    // entry brakes (#3941 slice 33): with slice 33's released carve the SPOT
    // loop arrives above the speed its gates were tuned for — the stair-rail
    // pop fires mid-turn (the run-out passes north of the rail) and the pipe
    // U-turn radius grows past letter A. A real skater brakes by slashing
    // across the line before the commit, and the loop now does too: bleed to
    // the tuned approach before the plaza turn (>5.8 east leg) and before the
    // far wall (>7.5 pipe leg). v5-scoped — v0's witness enters its own deep
    // line and pins are untouched. Threshold band measured wide (5.4–6.2 all
    // latch and close the sentence identically).
    // #8520: the east threshold rides 5.8 → 7.5. The cruise floor is 6.5 now
    // (CRUISE_MIN), so a 5.8 gate can never release on the east leg — the
    // brake held RIGHT for the whole leg and the loop orbited the leg-4
    // waypoint at the floor speed (measured: 7201 ticks, dist bottomed at
    // 4.1 and never captured). 7.5 sits above the floor with the pipe brake's
    // own number, so the brake fires on a hot arrival and hands the leg to
    // the steer at 6.5–7.5 — the approach band the widened leg-4 capture
    // (r 5.0) is re-grounded for.
    if (bot.v === 5 && !st.air && !st.grinding && st.speed > 7.5 && st.x > 10 && st.z > 2.5) {
        pad.right = true
        bot.wasAir = st.air
        return pad
    }
    if (bot.v === 5 && !st.air && !st.grinding && st.speed > 7.5 && st.x < -20) {
        pad.right = true
        bot.wasAir = st.air
        return pad
    }

    // U-turn at the far wall (v6 owns its own crest — the generic turn would
    // steal the steering off the climb; WP_RIM's own legs drive the crest)
    if (bot.v !== 6 && st.x <= -43.5 && Math.cos(st.heading) < -0.05) {
        pad.right = true
        if (st.slope > 0.18 && !st.air) pad.b = true
        if (bot.m > 2) bot.m = 0
        return pad
    }
    if (bot.i === 5 && st.x < -30 && Math.cos(st.heading) > 0.2) bot.i = 6
    // #3941 slice 126 — the SPIN line's pipe-exit advance (its exit leg sits
    // at index 8; the generic gate above is WP-shaped and never sees it).
    // Slice 128: the MEGA loop rides the SAME table, so it shares the advance.
    if ((bot.v === 8 || bot.v === 9) && bot.i === 7 && st.x < -30 && Math.cos(st.heading) > 0.2) bot.i = 8

    // #11141 — THE CAMPUS LAW: the campus is the first park whose line CLIMBS a
    // hill to a raised roof — the seat sits on the quad's flat (578, −8) facing
    // east, the hall ramp's roll-on climbs east from 580 on the same z, the
    // roof's coping line runs its north lip, and the campus's east wall stands
    // with its gate open — and the gap rides the SAME axis (z −12..−4, centred
    // on z −8), so the whole line is ONE STRAIGHT SHOT east at z −8: seat,
    // ramp, roof, pour, gap, bound, never a steer but the drift correction. The
    // plaza waypoints mean nothing here (the nearest sits ~570 m west) and the
    // generic steer below would turn the rider toward them: a U-turn off the
    // apron and west onto the baths — the run would leave the park within
    // seconds. The law: while the rider is on the campus' ground — x ≥ 576 (the
    // seam column; the campus is the world's east edge, so no other park ever
    // reads this) — the bot holds the line: it aims at the axis (z −8) twelve
    // metres ahead, pushes the flat, and PUMPS the climb (the ramp is a HILL
    // grade — 0.257 max — the pump's hill tier 3.2 out-climbs the relieved
    // gravity, #8520, so a slow rider walks the climb holding B). In the air the
    // law is silent — the roof-end pour's arc carries the flight over the apron.
    // Purely additive: every other choreography and every pinned line reads zero
    // bytes of this.
    if (st.x >= 576 && !st.air && !st.grinding && !st.manual) {
        const zt = -8
        const err = wrap(Math.atan2(zt - st.z, 12) - st.heading)
        const s = Math.max(-1, Math.min(1, err * 2.6))
        if (s > 0.12) pad.right = true
        if (s < -0.12) pad.left = true
        if (Math.abs(st.slope) < 0.18 && st.speed < 5) pad.b = true   // push the flat
        if (st.slope > 0.18 && st.speed < 10) pad.b = true             // pump the hill climb
        bot.wasAir = st.air
        return pad
    }

    // #11297 — THE CREST LAW: the crest is the park whose line CLIMBS a
    // staircase to the arch — the seat sits on the chain's axis (340, 0) where
    // all three switchback climbs align on-axis, the cap lips stack up the
    // terrace and the arch closes the tour at the head (380, 0). The plaza
    // waypoints mean nothing here (the nearest sits ~340 m west) and the
    // generic steer below would turn the rider toward them: a U-turn off the
    // apron and west onto the yards — the run would leave the park within
    // seconds. The law: while the rider is on the crest's ground — x ≥ 336
    // (the seam column) and x ≤ 384 (the park's own east edge) — the bot holds
    // the axis: it aims at z 0 twelve metres ahead (the heading stays east up
    // the staircase and z converges on the axis), pushes the flat and PUMPS
    // the climbs (each climb is a HILL grade — 0.9 over 4 m, the pump's hill
    // tier 3.2 out-climbs the relieved gravity, #8520, so the chain rides at
    // speed and not as a crawl). In the air and mid-grind the law is silent —
    // the cap's own lip carries the pop and the rail the grind. Purely
    // additive: every other choreography and every pinned line reads zero
    // bytes of this.
    if (st.x >= 336 && st.x <= 384 && !st.air && !st.grinding && !st.manual) {
        const err = wrap(Math.atan2(-st.z, 12) - st.heading)
        const s = Math.max(-1, Math.min(1, err * 2.6))
        if (s > 0.12) pad.right = true
        if (s < -0.12) pad.left = true
        if (Math.abs(st.slope) < 0.18 && st.speed < 5) pad.b = true   // push the flat
        if (st.slope > 0.18 && st.speed < 10) pad.b = true             // pump the climb
        bot.wasAir = st.air
        return pad
    }

    // #10977 — THE DECK LAW: the viaduct is the first park whose line rides a
    // raised band — the deck 5.4 over the towpath, ten metres wide. The plaza
    // waypoints mean nothing here (the nearest sits ~500 m west) and the
    // generic steer below would turn the rider toward them: a carve off the
    // band's side and down onto the towpath (measured — the frozen v5 pads'
    // steering presses turned the heading to +z by t=160 and dropped the rider
    // off the cap's edge at t=208, the tumble at 253). The law: while the
    // rider is on the viaduct's raised ground — x ≥ 480 (the seam column; the
    // viaduct is the world's east edge, so no other park ever reads this) and
    // y > 2.5 (the deck, the climb or a pier cap, never the towpath) — the bot
    // holds the line: it aims at the centreline twelve metres ahead, so the
    // heading stays east along the band and z converges on the band's middle.
    // In the air the law is silent — the launch's own arc carries the flight
    // over the missing span. Purely additive: every other choreography and
    // every pinned line reads zero bytes of this.
    if (st.x >= 480 && st.y > 2.5 && !st.air && !st.grinding && !st.manual) {
        // #11757 — THE CHAIN LAW: the viaduct's own steel catches the ridden
        // line. The chain runs collinear at 6.1 — but the deck law's
        // roll-on flies the chain by: the cap-500 edge's drop-away launch
        // reads LAUNCH air, which never latches (#8520), so the recorded line
        // flew UNDER the standing steel and the player's aimed ollies had no
        // chain to catch (pass 412: thirteen attempts, zero grinds). The law:
        // one press at the launch foot's window — grounded on the band, x
        // 496.5..497.5 (the foot's 0.5 either side), z on the chain's axis —
        // throws the ollie the mount needs; measured at the cruise floor
        // (6.5) the arc lands the trucks on the launch steel and the chain
        // links pop to pop (launch → span → landing on the lip's own reach,
        // #11757's steel). The window is RAIL-RELATIVE, not seat-relative —
        // #12660 re-seated the sheet to the head of the west band (491.5, 0)
        // and the law did not move: the seat's roll-on crosses the window's
        // west edge at the cruise floor and the press fires once (measured
        // t47, x 496.59). Edge-triggered and window-gated: the air/grinding
        // guards hold it off the ride and the landing reads east of the
        // window, so it fires once per approach — a bail that rolls back
        // west is the only re-press. Purely additive: the fly-under line
        // stays honest for every rider who does not press.
        if (st.x >= 496.5 && st.x <= 497.5 && Math.abs(st.z) < 1.2) pad.a = true
        const err = wrap(Math.atan2(-st.z, 12) - st.heading)
        const s = Math.max(-1, Math.min(1, err * 2.6))
        if (s > 0.12) pad.right = true
        if (s < -0.12) pad.left = true
        if (Math.abs(st.slope) < 0.18 && st.speed < 5) pad.b = true   // push the flat
        bot.wasAir = st.air
        return pad
    }

    // #11081 — THE RIM LAW: the baths is the first park whose line rides the
    // tank's own rim — the seat sits on the north-lip apron (530, −9) facing
    // east, the rim rail's line runs east from 534 on the same z, and the
    // drained bowl opens a step to the rider's right. The plaza waypoints
    // mean nothing here (the nearest sits ~530 m west) and the generic steer
    // below would turn the rider toward them: a U-turn off the apron and west
    // onto the viaduct's towpath — the run would leave the park within
    // seconds. The law: while the rider is on the baths' ground — x ≥ 528
    // (the seam column; the baths is the world's east edge, so no other park
    // ever reads this) — the bot holds the rim line: it aims at the lip twelve
    // metres ahead (the heading stays east along the lip and z converges on
    // the tank's north edge) and pushes the flat. In the air the law is
    // silent — the lip has no launch, but the gate keeps the arc honest.
    // Purely additive: every other choreography and every pinned line reads
    // zero bytes of this.
    if (st.x >= 528 && !st.air && !st.grinding && !st.manual) {
        const err = wrap(Math.atan2(-9 - st.z, 12) - st.heading)
        const s = Math.max(-1, Math.min(1, err * 2.6))
        if (s > 0.12) pad.right = true
        if (s < -0.12) pad.left = true
        if (Math.abs(st.slope) < 0.18 && st.speed < 5) pad.b = true   // push the flat
        bot.wasAir = st.air
        return pad
    }

    // #11378 — THE AMPHITHEATRE LAW: the amphitheatre is the first park whose
    // line climbs the bowl itself — the seat sits on the apron's flat (444, 0)
    // west of the tiers' reach, the bowl opens WEST at the diameter line (x
    // 446) toward the stage, and the five crescents (T1..T5, the crest's step
    // law on arcs — each 0.9 over 4 m) stack east to the top rim (T5, 4.5)
    // whose outer face is the launch. The plaza waypoints mean nothing here
    // (the nearest sits ~430 m west) and the generic steer below would turn
    // the rider toward them: a U-turn off the apron and west onto the
    // speedway's bank — the run would leave the park within seconds. The law:
    // while the rider is on the amphitheatre' ground — x ≥ 432 (the seam
    // column) and x ≤ 480 (the park's own east edge) — the bot holds the
    // diameter: it aims at the axis (z 0) twelve metres ahead (the heading
    // stays east up the tiers and z converges on the diameter), pushes the
    // flat and PUMPS the climbs (each tier is a HILL grade — 0.9 over 4 m,
    // the pump's hill tier 3.2 out-climbs the relieved gravity, #8520, so the
    // chain rides at speed and not as a crawl). In the air and mid-grind the
    // law is silent — the rim's own face carries the launch. Purely additive:
    // every other choreography and every pinned line reads zero bytes of this.
    if (st.x >= 432 && st.x <= 480 && !st.air && !st.grinding && !st.manual) {
        const err = wrap(Math.atan2(-st.z, 12) - st.heading)
        const s = Math.max(-1, Math.min(1, err * 2.6))
        if (s > 0.12) pad.right = true
        if (s < -0.12) pad.left = true
        if (Math.abs(st.slope) < 0.18 && st.speed < 5) pad.b = true   // push the flat
        if (st.slope > 0.18 && st.speed < 10) pad.b = true             // pump the climb
        bot.wasAir = st.air
        return pad
    }

    // steer toward waypoint (v4 rides WP_RAIL, v5 rides WP_SPOT, v6 rides WP_RIM)
    if (bot.i < (bot.v === 10 ? WP_AIR : bot.v === 6 ? WP_RIM : bot.v === 5 ? WP_SPOT : bot.v === 8 || bot.v === 9 ? WP_SPIN : WP).length) {
        const w = (bot.v === 10 ? WP_AIR : bot.v === 6 ? WP_RIM : bot.v === 5 ? WP_SPOT : bot.v === 4 ? WP_RAIL : bot.v === 8 || bot.v === 9 ? WP_SPIN : WP)[bot.i]
        if (Math.hypot(st.x - w.x, st.z - w.z) < w.r) bot.i++
        const err = wrap(Math.atan2(w.z - st.z, w.x - st.x) - st.heading)
        const s = Math.max(-1, Math.min(1, err * 2.6))
        if (s > 0.12) pad.right = true
        if (s < -0.12) pad.left = true
    }

    // pump the transitions
    if (st.slope > 0.18 && st.speed < 10 && !st.air) pad.b = true

    // #3941 slice 29 — PUSH OFF: a stalled flat crawl was the complaint itself
    // (#3406), so the autopilot kicks too — slow, flat, grounded, not mid-
    // grind. st.slope is the signed view along the heading; the sim gates push
    // on gradient magnitude, so |slope| here never asks for a push the sim
    // would grant less of (whenever the sim allows it, |slope| ≤ gm < 0.18 and
    // this presses). Pump and push can never share a tick — disjoint gates.
    if (Math.abs(st.slope) < 0.18 && st.speed < 5 && !st.air && !st.grinding) pad.b = true

    if (bot.cool > 0) bot.cool--

    // #5018 — the HEEL loop: the one side no other attract line can show.
    // Every other pop in the tour launches at ~8 m/s, and the sim's flip law
    // (speed > 5 ⇒ kick side) means those are always kick flips — a Heelflip
    // callout could only ever lie. #8520 moved the seat: the old plaza→pipe
    // mound crest pop bottoms at 5.27 m/s under momentum's hotter feed — still
    // above the law — so the crest no longer pays. The seat is now the mound's
    // own WALL: the sim's plant law (slope ≥ 0.70 — you drive into it) takes
    // the climb and buys the height with the ride, and PLANT_KEEP 0.55 leaves
    // ~4 m/s in the air — under the Heelflip's 5 m/s law. No brake, no crouch
    // key (the plant is an A press — the demo pads never duck, slice 139's law
    // holds by construction): the route's own wall pays for it. The press is
    // steer-free (the plant captures no spin) and waits the landing grace like
    // every other plant gate (#7850); the commit edge takes the first airborne
    // tick — the pop's airTrick is fresh and B is free (the pump gate is
    // air-off). The single press freezes the 360° target mid-air and the
    // landing settles clean, paying the wall's own tier beside the flick. The
    // showcase banks the heel flick it shows (slice 119 honesty). Purely
    // additive: every other style's plan is untouched.
    if (bot.v === 7) {
        if (!bot.hFired && bot.i === 4 && !st.air && !st.grinding && !st.manual && bot.seq < 0 &&
            bot.gseq === 0 && bot.cool === 0 && st.manualT <= 0 &&
            st.x <= -4 && st.z > 11 && st.slope >= 0.70 && st.speed >= 3.5) {
            bot.hFired = true; bot.cool = 90
            pad.a = true; pad.b = false
            pad.left = false; pad.right = false   // steer-free press — the plant captures no spin
        }
        if (bot.hFired && st.air && !bot.hFlip && !bot.bWas && st.speed <= 5) {
            bot.hFlip = true; pad.b = true   // the commit edge: mid-air, slow, single press
        }
    }

    // #3941 slice 126 — the SPIN loop (#3941): slam K2's steep south face
    // northbound (WP_SPIN leg 8) and the sim's WALL PLANT converts the climb
    // into a vy the air can spend. Steer is held RIGHT from the press through
    // the first half-turn (slice 37's hold law extends the ask 180→360 at the
    // boundary) and released at tick 55 — before the second boundary — so the
    // target freezes at Spin 360 and the board lands the word whole
    // (|rot| 360 ≥ 360−35−pad), shouted SPIN 360! by the slice-122 cabinet.
    // Gate mirrors the sim's own plant law (slope ≥ 0.70) so the press is
    // never a promise the wall won't keep; speed ≥ 4.5 buys the hang.
    // cool=90 at the press covers the landing (slice-119 precedent) — the
    // catch must not arm a manual into the tail of the spin.
    // #7850 — the press also waits out the landing grace (manualT ≤ 0). The
    // sim's manual-start rule fires on ANY A-edge while the grace is armed,
    // and momentum's hotter feed launches the bot off the crest drop-away
    // onto the QP shoulder one window before the press: the grace was still
    // alive at the old press tick and the sim ate it as Manual (t422, no
    // plant). Holding the press ~14 ticks for the grace to expire restores
    // the plant. The face climb bleeds the bot to ~3.9 m/s by expiry, so the
    // speed floor drops 4 → 3.5: still above the sim's own PLANT_SPEED (3.0)
    // with margin, and the wall keeps the board (climb ≈ 5 m/s·m/m pays).
    if (bot.v === 8) {
        if (!bot.pF && bot.i === 5 && !st.air && !st.grinding && bot.seq < 0 && bot.gseq === 0 &&
            bot.cool === 0 && st.manualT <= 0 && st.x <= -4 && st.z > 11 && st.slope >= 0.70 && st.speed >= 3.5) {
            bot.pF = true; bot.pT = 56; bot.cool = 90
            pad.a = true
            pad.right = true; pad.left = false   // steer AT the takeoff tick — the plant
            // captures spin from the press-in steer, so the ask starts with the pop
        } else if (bot.pT > 0) {
            bot.pT--
            if (bot.pT > 0 && st.air) { pad.right = true; pad.left = false }
        }
        // stalled short of the plant: the slam is the line's only detour — if
        // the wall was never caught at driving speed, abandon the spin and
        // resume the classic run (RIM doctrine: never a stuck bot, never a
        // promised word that was not banked).
        if (!bot.pF && bot.i === 5 && !st.air && !st.grinding && st.speed < 2) bot.i = 6
    }

    // #3941 slice 128 — the MEGA loop (#3941): the same nose slam, ASKED WITH
    // NOTHING. Slice 126's SPIN loop pays Spin 360 before the tier, so first-paid
    // hands its landing to the spin and MEGA AIR! has never stood on the callout
    // alone. v9 rides WP_SPIN byte-for-byte and presses A at the same gate, but
    // never steers: no press-in steer, no hold through the air (slice 37's ask
    // simply isn't made), so rot stays 0, no spin word is banked — and land()
    // pays Gap → Mega Air → WallPlant → Revert in one tick with the TIER as the
    // first vocabulary word. The pT window (90 ticks, longer than the ~84-tick
    // plant air) exists only to mute the waypoint steer while the board is
    // airborne; on the ground it is dead weight the legs never notice.
    // cool=90 at the press keeps the manual out of the landing (slice-119
    // doctrine), and Revert rides the toast behind its own tier word — the
    // first-paid guard slice 127 added, exercised, not extended.
    // #7850 — the same grace wait as v8 (manualT ≤ 0): the landing-grace
    // Manual was eating the steer-free press too; the plant only returns
    // once the press lands after the grace has expired. And the same floor
    // drop 4 → 3.5: the face climb bleeds the bot to ~3.9 m/s by grace
    // expiry, so the old floor would hold the press hostage until the stall
    // rule abandons the line (no plant, classic run). 3.5 still clears the
    // sim's PLANT_SPEED (3.0) with margin.
    if (bot.v === 9) {
        if (!bot.pF && bot.i === 5 && !st.air && !st.grinding && bot.seq < 0 && bot.gseq === 0 &&
            bot.cool === 0 && st.manualT <= 0 && st.x <= -4 && st.z > 11 && st.slope >= 0.70 && st.speed >= 3.5) {
            bot.pF = true; bot.pT = 90; bot.cool = 90
            pad.a = true
            pad.right = false; pad.left = false   // the press is steer-free — the plant captures nothing
        } else if (bot.pT > 0) {
            bot.pT--
            if (st.air) { pad.right = false; pad.left = false }   // steer-free air: no rotation, no spin word
        }
        // stalled short of the plant: same abandon doctrine as v8 — the slam is
        // the line's only detour; resume the classic run rather than idle.
        if (!bot.pF && bot.i === 5 && !st.air && !st.grinding && st.speed < 2) bot.i = 6
    }

    // #3941 slice 129 — the BIG loop (#3941): the middle tier closes. The
    // gap pop is the one pop whose height is a dial, and the Big Air band
    // (1.30–1.90) is what v10 stands on — the attract line that finally pays
    // the tier between the silent gap and the Mega slam. v10 rides v0's
    // drain and pops the SAME kicker lip at the CLASSIC gate 10 (RESTORED by
    // #7850 — this slice once shipped a one-tick-earlier press, but the
    // hotter momentum feed reads ≤1.29 on the early press across the whole
    // aim lane, the paid plateau went EMPTY, while the classic pop pays):
    // the straighter WP_AIR aim carries ~9.0 m/s into the ollie and the
    // sampled rise lands inside the band — 1.32 at the shipped aim (#8322
    // re-ground: the stall-speed feed moved the lane's quantization and put
    // the old aim 4.6 into its dead zone; 4.8 rides the east shoulder). The sim
    // samples the apex at tick granularity (the true parabola shaves
    // ~vy·dt/2), so the press's late side is a TWO-tick CUSHION at the
    // shipped aim: one tick of slip still reads 1.31, two reads 1.30 — both
    // inside the band. The press never steers — v0's lane arrives under the WP dead-
    // band, rot stays 0, no spin word exists to compete, and land() pays Gap
    // → Big Air in one tick with Gap off the whitelist by design (slice 127):
    // the TIER is the tick's first vocabulary word, so BIG AIR! stands
    // unaccompanied exactly as the original prints it. The far-coping Melon +
    // Revert follows behind its own burn — the loop speaks BIG AIR! first and
    // REVERT! last, mirroring v9's MEGA cadence one tier down. Zero new bot
    // fields and no v10-pad block: the discipline lives in the two touched
    // lines (press gate + WP_AIR), which is exactly what the slice's laws
    // grade.
    return pad
}

