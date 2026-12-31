// TIDAL RUSH — sim.js: THE RACE. Pure, seeded, 60 Hz, zero DOM, zero clock,
// zero Math.random. Every die the sim rolls rides one mulberry32 integer state
// carried INSIDE gs (snapshot/restore stays byte-exact, #494 law).
//
// Rules (Wave Race 64, N64 1996 — its five signatures, own IP):
//  • buoy slalom — gates alternate RED (pass on the right) and YELLOW (pass on
//    the left); judged by the craft's heading at the moment of physical passage
//    — abeam of the buoy, never at the circle's rim (#6168 rung 12);
//  • clean pass charges the sprint boost + scores; a miss (wrong side, or
//    skipping past the gate line) chokes the throttle for a beat;
//  • the hull rides the analytic swell field (water.js): matched surface vy on
//    the crests, airborne launches off kickers, landings splash;
//  • airborne + A spins a 360 (+250); full-lock steer in the air rolls a
//    BARREL (+200) — one trick per air, whichever completes;
//  • three laps against two seeded CPU skis; standings by unwrapped course
//    progress, so nobody games the gates.
//
// Rung 2 (#3104): STORM BAY is the same venue with the weather dialled to
// mutiny — the sea is a live table (`gs.seaCur`) blended toward a seeded
// per-lap re-roll (`gs.seaTarget`), lightning is scheduled by the sim's own
// rng, and gate judgement rides course PROGRESS instead of a lateral corridor,
// so skirting far outside the line can no longer escape judgement.
//
// Rung 3 (“BIG WATER”): the re-roll now TRAVELS. On each player lap crossing a
// squall front (`gs.front`, see water.js) sweeps the bay along the new swell's
// direction — behind it the new sea, ahead of it the old — and every hull
// sample mixes the two evaluated tables by the front weight, the same weight
// the vertex shader computes (drawn ≡ ridden across the front). A landed trick
// banks an air-time bonus; rivals take visibly different lines.

import { heightAt, surfaceVy, sunnySea, stormSea, mixHeight, mixVy, makeFront, frontW, WAVES, FRONT_SPEED } from './water.js'

export const DT = 1 / 60
export const LAPS = 3
export const SIM_MS = 1000 * DT

// #6846 TIME TRIALS — WR64's clock attack rides a FIXED course per entry. The
// course is buildCourse(seed), so a fixed seed IS the fixed course; the
// cabinet races these solo through THE CUT's out law (both rival seats
// struck). '7474' is 'tt' in ASCII — the seeds announce themselves.
// #6861 item 5: a THIRD course joins the book. The bay is visual law — two
// skies, two seas — so STORM II rides the storm bay with its own seed, and
// the book keys 'sunny'/'storm' stay byte-identical to the old bay keys (old
// records survive untouched; STORM II opens `tidalrush.tt.storm2`).
// The seed is MEASURED, not derived (the issue's rung-39 law): 64 seeds
// (0x74740003–0x74740042) × both bays swept with autoPad as the drivability
// proxy — every candidate finished, and 0x74740017 won the field on the
// cleanest run of the sweep: 74.2 s clock, 4.0 s worst gate silence (both
// shipped courses sit at 6.4–6.6 s), zero missed gates, layout distinct
// from both shipped courses. The 5 pathologies the sweep excluded all
// carried a >9.6 s gate silence — the stuck-in-the-chicane signature.
export const TT_COURSES = [
    { key: 'sunny', bay: 'sunny', seed: 0x74740001, name: 'SUNNY' },
    { key: 'storm', bay: 'storm', seed: 0x74740002, name: 'STORM' },
    { key: 'storm2', bay: 'storm', seed: 0x74740017, name: 'STORM II' },
]

// --- tunables ---------------------------------------------------------------
const V_MAX = 17.0            // m/s cruise (~61 km/h)
const V_BOOST = 1.32          // sprint multiplier while BOOST is burning
const THRUST = 7.5            // throttle authority (m/s^2)
const DRAG = 0.021            // quadratic drag → v_term = sqrt(T/DRG) ≈ 19
export { THRUST, DRAG, V_MAX, V_BOOST }
// Rung 43 (#6886): the sprint multiplier is a SPEED promise, and in a
// quadratic-drag world a speed promise costs thrust SQUARED (v_term = sqrt(T/D)).
// V_BOOST alone was fiction: the boosted cap 17×1.32 = 22.44 m/s sits ABOVE the
// drive's terminal sqrt(7.5/0.021) ≈ 18.9, so the cap never bound and sprint was
// only clamp removal (+11%). V_THRUST = V_BOOST² lifts the boosted terminal to
// 24.9 calm / 22.4 full storm, so the cap the law claims is the cap the hull
// rides. The NON-boosted drive is untouched — the tuned v_term ≈ 19 cruise law
// (the WR64 feel rungs) stays exactly as measured.
const V_THRUST = V_BOOST * V_BOOST
export { V_THRUST }
const TURN_K = 1.16           // rad/s at full lock, speed-scaled below
export const LEAN_MAX = 0.62  // body-lean angle at full lock (radians)
const LAUNCH_VY = -1.90       // one kicker law for both bays: surface falling this fast
                              // under a fast hull = kicker (rung 21 — the storm hair is gone)
const POP_LO = 1.2            // rung 38 (#6808): the crest-kick band the takeoff pop grades
const POP_HI = 2.8            // on — below LO the hull chatters (pop sits at the floor),
const POP_FLOOR = 0.12        // above HI it is full air. The band values are the prod-chunk fingerprint (esbuild mangles the names).
export const G = 9.81
// ---- slice 4: "the sea pushes back" (WR64 feel rung, measured by sweep) -----
// The hull's own attitude pulls speed along the water's gradient: a downhill
// bow gains, an uphill bow loses. Sampled from the SAME pitch samples the
// attitude block already takes — the hull feels what it looks at, no new
// sensor. Sunny max slope 0.369 → ±1.6 m/s² against THRUST 7.5: the sea
// pushes, it does not win.
export const SLOPE_COUPLE = 0.45
// Way-on through a turn scrubs speed off (lean = hull attitude, not the raw
// bar): a hull leaned over bleeds speed; one held straight keeps it.
export const SCRUB = 0.14
export const SINK_DECAY = 2.6  // trough-sink recovery rate (per second)
// The chord-sampled trough (mid − surfY) is a curvature measure: it physically
// caps near 0.1–0.2 m for this wave table, so the gain maps that range onto
// the full sink window (0 → 1) instead of waiting for a depth that never comes.
export const SINK_GAIN = 6.0
// ---- slice 5: "reading the sea" — the pack answers the ocean's push ----------
// Rivals read the water they are ABOUT to ride and answer it with the bar:
// downhill (read < 0) the sea is about to accelerate the hull — authority
// rises, scrub gets expensive — so the bar straightens and the run is
// harvested. The read is ONE-SIDED on purpose: the amplify-on-climbs half was
// measured (seed 7 sunny, MAKO) to cut a rival into the hero's bump bubble,
// where the contact law (speed ×0.985/tick, bumpPass) grinds 17 m/s down to a
// crawl below the launch gate — 30–55 s per rival. Straighten-only keeps the
// harvest and stays out of the pack's geometry. READ_REF 0.50 (not 0.30): at
// 0.30 the read saturated on EVERY sunny downhill and the drift locked MAKO
// against TUNDRA (seed 1234, 323-tick contact); at 0.50 sunny reads stay
// ≤0.79 and the 9-seed protocol runs clean — storm's 0.561 faces still
// saturate, so the harvest lives where the gradient is. Skill scales the read
// (MAKO sharper than TUNDRA): the tunable skill ceiling. The read is a pure
// water sample — zero rng draws, so the lockstep stream never moves.
export const READ_LOOK = 3.0   // base look-ahead, metres
export const READ_SPEED = 0.35 // extra look-ahead metres per m/s of speed
export const READ_BACK = 0.4   // stern anchor, fraction of the look-ahead
export const READ_REF = 0.50   // slope that saturates the read at −1 (sunny's
                               // 0.393 max chord reads ≤0.79; storm's 0.561 saturates)
export const READ_GAIN = 0.30  // steer straightening at a full read × full skill
// --- slice 6 (#6301.5): awareness of the push ----------------------------------
// A fall-line sampler riding the same front-mixed chord the attitude rides, and
// a skill-ceiling lean onto it for grounded rivals: the pack surfed the slope it
// already reads. Rivals only — the head keeps the plain pad, so the win pins
// still prove the course, not the law.
export const PUSH_SKILL = 0.92 // the ceiling: below it the law sleeps (MAKO 0.985
                               // rides at ceil 0.81, TUNDRA 0.94 at 0.25)
export const PUSH_GAIN = 0.25  // lean per radian of fall-line error at full ceiling
export const PUSH_E = 1.4      // gradient chord, metres — the attitude block's e
// --- rung 14 (#6168): the gate-approach easing law -----------------------------
// The measured disease (probe14f/g, 24 races): 228 rival gate misses, 96% of
// them YELLOW, gate 3 alone eating 130 — the hulls arrive ~10 m wide of the
// buoy at the major-axis bulge, launch off a crest with the heading frozen,
// land wide and ride FULL rudder (steer saturated) the whole window: the
// corner lift caps the speed but never sheds it, so the line never converges
// before the judgment point. Steer-gain is ruled out by data (already
// saturated); the only lever is speed. The shapes: continuous wrong-side
// braking fixed the sides (Σ228→55) but crawled the field (gap 8.5→30-48 s,
// probe14h); the BOUNDED floor sheds the excess speed once and sleeps below
// it (probe14i). Measured, 24 races: Σ misses 228→162, yellow 219→156, gate
// 3 130→100, P1 23→24/24, head finT untouched (79.6→79.4), field gap
// 8.5→15.4 s. Rival-only — the head "never brakes" is canon and the win pins
// prove the course with the plain head. Grounded + un-armed only (an airborne
// brake IS the flip commit — rung 8 canon). Zero rng draws: the lockstep
// stream never moves here. Rung 15 widened the window 20→35: measured WITH the
// staging law the pair is Σ70/24 races (probe15c) — ease-only at 35 is Σ171,
// staging-only is Σ115 and loses a P1; the combo is the law.
export const SQ_EASE_R = 35   // metres to the gate — the window the ease reads in
export const SQ_EASE_V = 10   // m/s — above this the hull carries too much for the turn
export const SQ_EASE_F = 0.3  // the gas floor while the ease holds — ease, never anchor
// rung 15 (#6168): THE STAGING LAW — square up EARLY through the bulge. The
// measured disease (probe15, 24 races): 149/162 misses sit WIDE outside the
// ellipse at judgment, 97/100 of gate 3, and 117/134 of the launched hulls were
// already wrong-side AT launch — the drift builds upstream through the
// major-axis bulge and the 20 m ease window cannot flip a saturated heading
// before the gate judges at passage. So a wrong-side rival 20–55 m out aims at
// a point STAGE_UP metres UPSTREAM of the buoy on a doubled correct-side
// offset: the heading is already across the buoy line when the gate reads it.
// The numbers are the measured shape (probe15c): 12 m upstream Σ116, 18 m Σ70,
// 26 m Σ167 with the field gap at 29.6 s; a single offset Σ77 with gate 3 back
// at 43. Grounded only — the air belongs to the trick commit (rung 8 canon).
// Zero rng draws: the lockstep stream never moves here.
export const STAGE_R0 = 20   // metres — inside this the plain target + the ease own the approach
export const STAGE_R1 = 55   // metres — beyond this the upstream point is a slingshot
export const STAGE_UP = 18   // metres upstream of the buoy the staging point sits
export const STAGE_X = 2     // the correct-side offset multiplier at the staging point
// rung 17 (#6168): THE DRIFT-derivative CONVERGENCE — the blind spot with a
// trigger. Measured disease (probe16, the Σ70 residue): 19 wide-correct skips,
// all red gates, storm-heavy — hulls drifting WIDE on the CORRECT side (d
// 12–18 m, never entering the 9 m circle) while every law sleeps: staging and
// the ease fire wrong-side only, and the plain target's inward correction is
// too weak against the storm crosswind at the bulge. The read is the DRIFT,
// not the position: the hull's own velocity projected on the gate's lateral
// axis (pure state — zero rng draws, no history). Wide AND widening → a steer
// bias fights the widening directly, proportional to the rate; the bias
// releases the moment the widening stops, so the hull converges back to its
// plain line instead of being slung to a new approach angle (V3's disease:
// intercept ≠ chord-ride), and the designed wide line (STABLE — rate ≈ 0)
// sleeps (V2's disease: it could not tell designed-wide from drift).
export const DRIFT_W = 9   // metres of correct-side offset — beyond the designed line (2.3/3.6) the law wakes
export const DRIFT_R = 55    // metres — the same window the staging law owns
export const DRIFT_K = 0.35  // steer per m/s of widening
export const DRIFT_B = 0.4   // the bias ceiling — a nudge, never a re-aim
// rung 42 (#6870): THE GATE-SETTLE CONVERGENCE — the wrong-side MIRROR of the
// drift law, opened to EVERY hull, the rider's included. Measured disease
// (probe-tidal-gate3, the live census): gate 3 is the field's top miss hotspot
// — 65 of the 148 Σ misses (44%) — and they ride the WRONG (outboard) side:
// the major-axis bulge throws hulls wide upstream and the storm crosswind shoves
// them further out (wind·lat reads wrong-side at the yellow gate), so at judgment
// they sit 5–20 m outboard and still open, converging only ~4 m/s. The pack
// already settles (the ease slows it, the staging re-aims it, the drift law pulls
// a wide-CORRECT hull back); the head and the rider keep the plain line and arrive
// wide with nothing steering them back. So ANY hull wrong-side inside the settle
// window takes a bounded rudder bias toward the correct side — the boat settles
// onto the line the way the pack's does, and the rider FEELS it grab. It is the
// drift law's wrong-side twin: a nudge, never a re-aim (CONV_B ceiling), and blind
// inside CONV_R0 so a hull already at the buoy is past the law (the tight
// wrong-side miss-pins at ~3.6 m never wake it). Grounded + un-armed only — the
// air canon fences it exactly like the ease and the drift (rung 8). Zero rng
// draws: the lockstep stream never moves here.
export const CONV_R0 = 5    // metres — inside this the hull is at the buoy; the law sleeps
export const CONV_R1 = 30   // metres — the settle window; the bulge throws hulls wide in here
export const CONV_K = 0.05  // steer per metre of wrong-side offset
export const CONV_B = 0.35  // the bias ceiling — a nudge, never a re-aim
const TRICK_RATE = 9.5        // rad/s spin while A held airborne
const BARREL_RATE = 10.0      // rad/s barrel roll while steer is pinned airborne
// #3276 flips + handstands — pitch verbs on the SAME six bits the wire already
// carries: brake-alone airborne tips the nose over the tail (FLIP, harder than
// a flat spin, worth more); brake WITH throttle commits nose-down past vertical
// and HOLD it (HANDSTAND, paid per inverted chunk — rung 46). Autopilots never
// brake, so a flip/handstand is always a committed input — never an accident.
const FLIP_RATE = 11.0        // rad/s back-flip pitch while brake held alone
export const FLIP_BAND = Math.PI * 2 - 0.6 // rotation that banks the flip (stepCraft's pay check rides this)
const HAND_RATE = 7.0         // rad/s nose-down pitch while brake + throttle held
const HAND_VERT = 1.15        // rad nose-down past which the rider reads inverted
const HAND_STEP = 0.16        // seconds inverted per payment — rung 23 set
// this law, rung 46 (#6921) re-fit it: the window must fit the air the game
// generates. Rung 23 fit the 1.45 s census ceiling of its day (3 × 0.5 +
// 0.164 = 1.664 s → 0.4 → 1.364 s window). Rung 44's launch law cut hand-armed
// airs to a 0.70–0.72 s ceiling (probe-tidal-air-census), so 1.364 s never
// fit and the advertised full 3/3 charge could never pay — only partial
// chunks did. 0.16 is the largest 0.01 step whose window (0.164 + 3 × 0.16 =
// 0.644 s) fits the 0.70 s ceiling with ≥3 ticks (0.05 s) of margin:
// (0.70 − 0.164 − 0.05)/3 = 0.162. Trick economy holds: 0.644 > spin 0.598
// > flip 0.517.
const HAND_PAY = 150          // points per inverted chunk (rung 46: 0.16 s each)
const HAND_CAP = 3            // pays per air — the hold must end sometime
const AIR_BONUS_RATE = 50     // score per second of hang-time under a landed trick
const AIR_BONUS_CAP = 100     // a 2 s send gets the whole cap
// --- #6969 rung 47 — THE HOP: the skip verb answers the dead button ----------
// Until this rung `pad.a` was read in exactly ONE place — the airborne spin —
// so on the water the trick button was dead, and in SUNNY the sea owns the air
// (launch ratio 2.33 storm:sunny): the scoring half of the game read as broken
// before the first kicker. WR64's second signature verb answers it: A on the
// water HOPs the ski — a short ballistic skip over the chop, EDGE-TRIGGERED
// (one hop per press, `aWas`), gated on GO (`lightPhase >= 1`) and `!finished`
// (step() already feeds NO before GO, so the gate is doubled), on a
// post-touchdown cooldown. THE SKIP IS NOT THE SEND: hop air pays NOTHING —
// `c.hopAir` gates the whole pay chain (trick points, the trick sprint charge,
// the air bonus; `lastLand` reads plain), so the trick economy is byte-
// identical for real sends and the win pins ride the unchanged stream (autoPad
// sets `a = c.airborne && ...`, and at this rung rivalPad kept `let a = false`
// grounded — the field never hopped; rung 51 (#7041) gave the pack the trough
// skip on the straights through this same law, the win pins measured
// unchanged). The cost is real: airborne steering authority is 0.35 and
// the touchdown pays the exit law. Zero rng draws — the lockstep stream never
// moves, and `a` already rides the six-bit wire (#3244 item 6 law).
export const HOP_VY = 2.2           // m/s takeoff — apex ~0.25 m, ~0.45 s of air
export const HOP_CD = 0.55          // s on the water after a touchdown before the next hop
// --- rung 51 (#7041): the rival's trough read — the SHAPE of a skip ------------
// The pack runs the player's verb on the straights: the water must fall into a
// dip ahead (DIP) and climb again past it (RISE) — a fall alone is a crest
// face, the rise is what makes it a trough to skip instead of a launch to
// steal. Measured over the 10 win-pin runs (5 seeds × 2 bays): 7–13
// hops/rival/race — an event, not a texture; a shape-blind read triples it.
export const HOP_SEE = 3            // m base look-ahead of the dip sample
export const HOP_SEE_V = 0.3        // s of travel added to the look-ahead (look = SEE + SEE_V·speed)
export const HOP_FAR = 5            // m past the dip to the far-side (rise) sample
export const HOP_DIP = 0.4          // m the water must fall into the dip ahead
export const HOP_RISE = 0.3         // m the water must climb again past the dip
// --- slice 6 — THE EXIT (#6168 chain): touchdown is no longer a flat whisper --
// How the hull meets the water decides how much way it keeps — WR64's own canon:
// land it straight with the gas on and the ski drives out of the splash with
// ALL its way; bail on the brake, land it leaned over, or slam it down and the
// water keeps the difference. Quality = commit + straightened hull + softness;
// the impact term is risk/reward (sending harder lands harder), the other two
// are the player's. Constants are hand-copied into the §21 pins — they ARE the law.
export const EXIT_COMMIT = 0.55  // weight: throttle/brake committed at the splash
export const EXIT_LEVEL = 0.35   // weight: hull straight (lean → 0) at the splash
export const EXIT_SOFT = 0.10    // weight: soft touchdown (absorb → 0)
export const EXIT_BRAKE = 0.2    // commit band: brake held (or gas+brake) = bailed
export const EXIT_COAST = 0.5    // commit band: coasting = the hull settles
// The floor is a MEASURED design quantity, not an inferred copy (#6168 rung,
// carried by #6581): the old 0.92 never bound — mean exit loss 0.152 m/s over
// the nine pinned seeds, worst real landing (q=0.404) 4.8%, and the theoretical
// worst corner (brake + full lean + slam, q=0.11) only 7.1%: the water's toll
// was invisible, so "land parallel, gas on" had no other side a player could
// feel. At 0.80 the corner loses 17.8% (~2 s of race), the real sloppy tail
// ~12%, the mean doubles — and the field still races 9/9 wins on both bays,
// the disciplined middle (q>=0.85) within 3%, a clean exit keeping ALL of it.
export const EXIT_MIN = 0.80     // the worst exit keeps 80% of its way
export const EXIT_MAX = 1.00     // a perfect exit keeps ALL of it
// --- rung 7 — THE BUMP (#6168): contact pays for IMPACT, never for mere touch --
// The old law ground both hulls ×0.985 EVERY tick inside the 2.4 m bubble —
// geometry-blind (it bit even separating hulls) and compounding over stuck
// contact: slice 5 measured it grinding 17 m/s to a crawl below the launch
// gate (30–55 s per rival) and had to build its one-sided read around the
// stick. WR64 canon: boat-to-boat contact is racing — you shoulder a rival
// off the line and they lose way; a graze costs nothing. The new law reads
// the CLOSING speed along the contact normal: the hull moving into the other
// pays a small toll, the hull being moved into pays the sink. It self-resolves
// — equal speeds along n mean zero closing, and the contact goes free. Zero
// rng (the lockstep stream never moves); speed is already in the referee hash.
export const BUMP_R = 2.4       // bubble radius (metres — unchanged from the old law)
export const BUMP_PUSH = 0.5    // positional separation per hull per tick (unchanged)
export const BUMP_SINK = 0.015  // per tick: share of the impact the absorbed hull loses
export const BUMP_TOLL = 0.005  // per tick: share of the impact the initiator pays
export const BUMP_MAX = 6.0     // m/s impact cap — a head-on saturates, never explodes
export const BUMP_EPS = 0.05    // m/s closing under which contact is a graze — free
// Rung 45 (#6894): THE CONTACT-ECONOMY TAIL — a bump costs a fixed amount, a
// shove never compounds. The contact census (probe-tidal-contact-census) over
// 6 seeds × 2 bays measured the rung-7 law's one remaining disease: no per-
// episode bound. A sustained lock (hull pair in continuous contact, the sink>
// toll asymmetry keeping the closing speed alive) ground 7.81 m/s out of one
// hull in a single 4 s episode — ~46% of racing speed, and unbounded. The old
// FATAL grind (17 m/s → a crawl over 30–55 s) is gone; its shape survived as
// this tail. The cap bounds one contact episode's sink at BUMP_EP_SINK: every
// light contact in the census (<1.0 m/s, six episodes) pays in full, the heavy
// sustained grinds (1.0–7.81, seven episodes) are floored here — worst case
// 7.81 → 1.5, −81%. The toll is never capped (the rammer always pays), the
// positional push is untouched, and a new episode (pair separated, then back
// in contact) starts with a fresh budget. Zero rng; the ledger never enters
// the referee hash.
export const BUMP_EP_SINK = 1.5 // m/s — max sink ONE hull pays per contact episode
// Rung 11 (#6168): the headland SKIMS, it does not anchor. Measured on the
// old law (flat ×0.90/tick, nose kept): a 17 m/s head-on AND a 70° glancing
// hit both settled at ~1.1 m/s with the heading never moving, and escaping
// cost 6 s of full-throttle crawl — a race in a 70 s race, gone. The scrub
// is now proportional to how head-on the hit is (into = nose component along
// the outward bank normal) and the heading rolls toward the tangent of
// travel, so a glancing hit skips off and a head-on one is turned along the
// shore the way water leaves a headland. Zero rng; the position clamp (and
// with it "the bay is bounded") is untouched.
export const WALL_GRIND = 6.0   // per SECOND: share of speed the bank scrubs at full head-on (0.10/tick at the 60 Hz tick)
export const BANK_FLOOR = 6.0   // #11774 scout r27: the throttle floor along the bank (m/s) — grind may slow a
                                // banked hull, but gas held never sinks it to a stuck ski below this
export const SKIM_RATE = 3.0    // rad/s the heading rolls toward the shore tangent at full head-on
const BOOST_DRAIN = 0.30      // meter per second while sprinting
const GATE_R = 9.0            // judgement radius around a buoy
const SKIP_MARGIN = 14        // past the gate line by this much unjudged = miss
const PENALTY_T = 1.5         // throttle choked this long after a FULL skip
const PENALTY_GRAZE = 0.75     // rung 41 (#6865): a wrong-side clip AT the buoy
                              // chokes shorter — the census (probe-tidal-miss-
                              // census) measured hero misses 30/36 wrong-side
                              // grazes vs 6 skips: the flat 1.5 s billed the
                              // common near-miss the same as the dropped gate.
const PENALTY_CAP = 0.35
// Rung 36 (#6788): THE FALSE-START LAW — the lights stop being theater. The
// reds force every pad to NO, but a seat's raw throttle is still in hand:
// hold it past JUMP_TH and you jumped the gun. At GO the mark pays JUMP_T
// seconds of the SAME choke a gate miss pays (WR64 hauled you back to the
// line; here the bay holds the boat and the bill comes due at the start).
// Reads the synced pad bits only — zero rng draws, lockstep-safe. Autopilots
// are never marked: rivalPad only runs once gatesOpen, and the DEV autopilot
// hooks disarm gs.jumpArm for their steps.
export const JUMP_TH = 0.5    // raw pad throttle past this during the reds = a jump
export const JUMP_T = 1.1     // seconds of choked throttle paid at GO
// Rung 49 (#12733): THE ROCKET START — the REWARDED half of the lights. The
// WR64 manual (Nintendo, 1996): "Press the A button at the timing when the
// start signal light turns green. If timed correctly, the engine's power
// level rises (Level Up) up to Max Power." The bay shipped only the punishing
// half (#6788: gas held through the reds = JUMPED THE GUN). This is the other
// half: a raw A EDGE inside the ROCKET_W window after GO on a hull that did
// not jump levels the engine — LAUNCH_T seconds of LAUNCH_MUL thrust. The
// press is consumed (aWas stamped) so the same press cannot also hop; an A
// HELD through the reds is not an edge at GO (aRawWas tracks the raw stream
// through the reds), so the hold keeps its old law — the GO hop. A jumper is
// never levelled: the choke stands alone. Reads the synced pad bits only —
// zero rng draws, lockstep-safe. Autopilots are never levelled: the box reads
// seat pads only, same arm law as the jump.
export const GO_T = 1.4       // the GO tick: lightPhase saturates here (the reds' length)
export const ROCKET_W = 0.45  // seconds after GO in which an A edge levels the engine
export const LAUNCH_T = 1.2   // seconds of levelled thrust a rocket start pays
export const LAUNCH_MUL = 1.75 // thrust multiplier while levelled
// Rain is gameplay (#3191): inside the squall band the hull drags and drifts.
export const RAIN_DRAG = 0.005 // extra quadratic drag × rain — v_term 19 → ~16.9 m/s
export const RAIN_PUSH = 1.55 // m/s crosswind drift at full rain, along the new swell
export const RAIN_VIS = 0.72  // gate dimming ceiling — the shell lerps buoy colours by this

// --- seeded rng as pure state-in/state-out (JSON-safe) ----------------------
export function rnd(s) {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return [((t ^ (t >>> 14)) >>> 0) / 4294967296, s]
}
const rand = (gs) => { const [v, s] = rnd(gs.rngS); gs.rngS = s; return v }

// --- SUNNY BAY course ---------------------------------------------------------
// A closed slalom ellipse; 10 gates alternate red/yellow. The start/finish is
// gate 0's arc. Dense polyline samples give every craft a monotone progress.
export const RX = 74
export const RZ = 46
export const N_GATES = 10
const N_SAMPLE = 720
// rung 39 (#6847): how far a gate may slide off its base angle, as a fraction
// of one gate slot. < 0.5 keeps the cyclic order for every seed (a gate can
// never reach its neighbour's base angle), and the wrap gap onto the PINNED
// gate 0 keeps ≥ (1 − GATE_JITTER) slots. Exported so the checks can bound it.
// 0.08 is the MEASURED envelope, not the math max: win/loss is chaotically
// sensitive to gate geometry, and a broad 25-seed × 2-bay sweep (autoPad as the
// drivability proxy) wins 50/50 with no orbit-style slow races at 0.08, while
// 0.10–0.24 each grow a stuck-in-the-chicane race (e.g. seed 11 storm lap 3
// orbits a jittered gate for ~25 s). 0.08 still lays four genuinely distinct
// GP courses — gap spread 14–24 m per course vs the old uniform 38 m — so the
// season's "four distinct races" claim is true AND every course stays winnable.
export const GATE_JITTER = 0.08

export function courseSamples() {
    const pts = []
    for (let i = 0; i < N_SAMPLE; i++) {
        const a = (i / N_SAMPLE) * Math.PI * 2
        pts.push({ x: RX * Math.cos(a), z: RZ * Math.sin(a) })
    }
    return pts
}

// The seed's per-gate jitter draws, local to the course: gs.rngS never sees
// them (zero new draws in the lockstep stream; stateHash never mixes geometry).
// Shared by buildCourse and coursePreview so the sheet mini-map (#6850) can
// never disagree with the race it previews.
function gateJitters(seed) {
    let cs = ((seed >>> 0) ^ 0x9e3779b9) >>> 0
    const jit = []
    for (let i = 0; i < N_GATES - 1; i++) {
        const [v, ns] = rnd(cs)
        cs = ns
        jit.push(v - 0.5)
    }
    return jit
}

// Unit-circle gate positions + colours for the NEXT RACE sheet (#6850 item 2):
// the same angle law buildCourse uses, so the preview IS the course's rhythm.
// Gate 0 stays pinned at the top of the map ("off the beach"); colours match
// the in-game gates (even = red, odd = yellow).
export function coursePreview(seed) {
    const jit = gateJitters(seed)
    const gates = []
    for (let i = 0; i < N_GATES; i++) {
        const base = (i / N_GATES) * Math.PI * 2 - Math.PI / 2
        const a = i === 0 ? base : base + jit[i - 1] * 2 * GATE_JITTER * ((Math.PI * 2) / N_GATES)
        gates.push({ u: Math.cos(a), v: Math.sin(a), color: i % 2 === 0 ? 'red' : 'yellow', gate: i })
    }
    return gates
}

export function buildCourse(seed) {
    const pts = courseSamples()
    const arcs = [0]
    let len = 0
    for (let i = 1; i <= N_SAMPLE; i++) {
        const a = pts[i - 1], b = pts[i % N_SAMPLE]
        len += Math.hypot(b.x - a.x, b.z - a.z)
        arcs.push(len)
    }
    // rung 39 (#6847): the seed lays the course. Gate 0 — the start/finish
    // "off the beach" — stays pinned, so the grid and every lap-1 line never
    // move; gates 1..N−1 slide along the SAME ellipse inside their slot, so
    // the shore, the props and the bay bounds are untouched and only the
    // corner rhythm changes: tight chicane seeds vs long-flat seeds. The
    // jitter chain lives in gateJitters() — shared with coursePreview.
    const jit = gateJitters(seed)
    const gates = []
    for (let i = 0; i < N_GATES; i++) {
        const base = (i / N_GATES) * Math.PI * 2 - Math.PI / 2 // first gate off the beach
        const a = i === 0 ? base : base + jit[i - 1] * 2 * GATE_JITTER * ((Math.PI * 2) / N_GATES)
        const x = RX * Math.cos(a), z = RZ * Math.sin(a)
        // tangent of travel (counter-clockwise on x-z as drawn)
        const tx = -RX * Math.sin(a), tz = RZ * Math.cos(a)
        const tl = Math.hypot(tx, tz)
        const tangent = { x: tx / tl, z: tz / tl }
        // angle → polyline-sample index (the arc table is a function of angle;
        // the mod folds the negative wrap near the beach onto the far side)
        const j = Math.min(N_SAMPLE, Math.round((((a / (Math.PI * 2)) % 1 + 1) % 1) * N_SAMPLE))
        gates.push({
            x, z,
            color: i % 2 === 0 ? 'red' : 'yellow',
            arc: arcs[j],
            tangent,
            // which lateral side the CORRECT pass keeps the buoy on, world-frame:
            // red ⇒ buoy right of heading ⇒ craft passes left of buoy.
            side: i % 2 === 0 ? -1 : 1,
        })
    }
    return { pts, arcs, len, gates, seed: seed >>> 0 }
}

// #10585 scout r15 — WR64's Stunt Mode is fed by rings and ramp stunts, and
// the ring half was missing from this cabinet's POINTS RUN: the fixed course
// carried zero collectibles, so the mode rode race water. The ring line is
// pure course data — two rings per gate gap, read off the course's own arc
// table so a ring sits on the line the hull actually rides. The sim holds no
// mode: index.jsx seats `gs.rings` for a stunt run and the tick judges
// whatever collectibles ride the game; every other race keeps `rings: null`.
export const RING_PAY = 100
export const RING_R = 1.5
export function buildStuntRings(course) {
    const rings = []
    const n = course.gates.length
    for (let i = 0; i < n; i++) {
        const a = course.gates[i]
        const b = course.gates[(i + 1) % n]
        let gap = b.arc - a.arc
        if (gap < 0) gap += course.len
        for (const f of [0.34, 0.68]) {
            const s = (a.arc + gap * f) % course.len
            // arc -> polyline sample: the arcs table is cumulative length
            let j = 0
            while (j < course.arcs.length - 1 && course.arcs[j + 1] < s) j++
            const p = course.pts[j % course.pts.length]
            const q = course.pts[(j + 1) % course.pts.length]
            const tl = Math.hypot(q.x - p.x, q.z - p.z) || 1
            rings.push({ x: p.x, z: p.z, tangent: { x: (q.x - p.x) / tl, z: (q.z - p.z) / tl }, i: rings.length, taken: false, fx: 0 })
        }
    }
    return rings
}

// #11452 — the two laws that make the BAY itself playable. WR64's pack racing
// rewards sitting in a rival's wake, and its course lays boost strips on the
// water; this cabinet only punished contact ("SHOVED — NO DAMAGE") and paid
// speed out of gates and tricks, so pack racing read as racing alone in
// traffic and no place on the bay paid a burst. Both laws are course/water
// law, both deterministic, both ZERO rng draws — the lockstep stream stands
// still. The tow is pull, not contact relief: BUMP_R contact still shoves and
// bills exactly as the rung-7 law (#6168) rules it.
export const TOW_R = 22      // metres behind a rival the wake reaches
export const TOW_LAT = 5     // metres — the wake's lateral half-width
export const TOW_K = 0.9     // m/s² of pull at the wake's centre line
export const TOW_CAP = 1.6   // m/s² ceiling — stacked wakes never runaway
export const PAD_R = 3.2     // metres — the pad's touch band
export const PAD_PAY = 0.16  // sprint charge per touch (the meter is 0..1)
export const PAD_CD = 8      // seconds before a touched pad re-arms
// One pad per gate gap, late in the gap (the ring line sits at 0.34/0.68 of
// the same gap): a strip to hold the line into the NEXT gate, read off the
// course's own arc table so it sits on the line the hull actually rides —
// the ring law's honesty, #10585. Pure course data: every race carries it.
export function buildPads(course) {
    const pads = []
    const n = course.gates.length
    for (let j = 0; j < n; j++) {
        const s = (course.gates[j].arc + (course.gates[(j + 1) % n].arc - course.gates[j].arc + course.len) % course.len * 0.78) % course.len
        let k = 0
        while (k < course.arcs.length - 1 && course.arcs[k + 1] < s) k++
        const p = course.pts[k % course.pts.length]
        const q = course.pts[(k + 1) % course.pts.length]
        const tl = Math.hypot(q.x - p.x, q.z - p.z) || 1
        pads.push({ x: p.x, z: p.z, tangent: { x: (q.x - p.x) / tl, z: (q.z - p.z) / tl }, i: j, t: -99 })
    }
    return pads
}

// Unwrapped progress along the course: nearest polyline sample, delta wrapped
// to (-half, +half] so the loop crossing is continuous. Returns {s, idx}.
function progressAt(course, prevIdx, prevS, x, z) {
    const pts = course.pts
    let best = prevIdx
    let bestD = Infinity
    for (let k = -24; k <= 24; k++) {
        const i = (prevIdx + k + N_SAMPLE) % N_SAMPLE
        const p = pts[i]
        const d = (p.x - x) * (p.x - x) + (p.z - z) * (p.z - z)
        if (d < bestD) { bestD = d; best = i }
    }
    const half = course.len / 2
    let ds = course.arcs[best + 1] - course.arcs[prevIdx + 1]
    if (ds > half) ds -= course.len
    if (ds < -half) ds += course.len
    return { s: prevS + ds, idx: best }
}

// --- craft -------------------------------------------------------------------
function makeCraft(id, name, color, startArc, skill, top = 1) {
    return {
        id, name, color, skill, top,
        arc: startArc,                 // spawn position along the course
        x: 0, z: 0, y: 0,
        heading: 0,                   // radians; (+x=sin, +z=cos convention)
        speed: 0, throttle: 0, steer: 0,
        rain: 0,                      // squall intensity at the hull 0..1 (#3191)
        padsTaken: 0, tow: 0,        // #11452: boost-pad touches + this tick's wake pull
        lean: 0, pitch: 0, roll: 0,
        airborne: false, vy: 0, spin: 0, spinArmed: false, trickPts: 0, trickArmed: 0,
        rollSpin: 0, airT: 0,        // barrel radians + hang-time accumulated this air
        flipAng: 0, hsT: 0, hsPaid: 0, trickClaimed: false, // #3276: flip radians + inverted hold
        // #3280: grab pose (none|flip|handstand) + what the last landing paid.
        // Both are derived from inputs/pads the wire already carries — purely
        // cosmetic state: pads, hash and scores are untouched by them.
        grab: 'none', lastLand: 'plain',
        // #3351 takeoff-pop / touchdown-absorb strength, 0..1: the two MOMENTS
        // the hull leaves the crest and slaps back. Same cosmetic kind as grab/
        // lastLand — set from sim signals at the event, decayed per tick, never
        // on the wire, never in the hash. The rider's jump/land pose rides them.
        pop: 0, absorb: 0, sink: 0, // sink: slice-4 trough bite — cosmetic, never hashed
        // slice 6 — THE EXIT: quality (0..1) of the hull's last drive-out,
        // captured at touchdown. Same cosmetic kind as pop/absorb: never in
        // the hash, never on the wire. The renderer's bow rooster and the
        // seat's drive-out tone ride it; the physics rides the multiplier.
        exitQ: 0,
        // #6882: the settle tell — the signed bias strength of the gate-settle
        // law's CURRENT pull on this hull (0 = asleep). Same cosmetic kind as
        // pop/exitQ: an echo of the law's own fire, decayed per tick once the
        // hull settles, never in the hash, never on the wire. The renderer's
        // wake tell rides it; the physics rides the steer bias it echoes.
        convTell: 0,
        boost: 0, boosting: false,
        penalty: 0,                   // seconds of choked throttle left
        // #8006: which rule the burn broke — 'side' (wrong-side clip at the
        // buoy), 'skip' (the gate dropped) or 'jump' (throttle held through
        // the reds). Cosmetic like pop/exitQ: the chip names it, the hash
        // never reads it, the wire never carries it. '' = no burn lit (or a
        // pre-#8006 snapshot, which the HUD answers with the old string).
        penCause: '',
        jumped: false,                // #6788: marked for throttle held through the reds
        score: 0,                     // #3220: this hull's own bank — humans ride
        // MAKO/TUNDRA now, so the scoreboard must follow the seat, not the bay's
        // hero. hull 0 additionally banks into gs.score (the legacy hero bank).
        human: false,                 // #3220: seat is a live wire pad, not autopilot
        rainOn: false,               // per-hull squall-edge memory (human hulls)
        lap: 1, judged: new Array(N_GATES).fill(0), // 0 pending, 1 clean, -1 missed
        judgedEpoch: 0,
        progress: 0, progIdx: 0,
        targetArc: -1e6,            // unwrapped arc of the next pending gate (progress-based judging)
        targetIdx: 0,
        finished: false, finishT: 0,
        hits: 0,                      // rival-to-rival bumps (spark, no damage)
        // #6969 THE HOP: hop-air flag + post-touchdown cooldown + the A edge
        // memory. hopAir/hopCd are sim law (they gate the pay chain and the
        // re-hop); aWas is the consumed pad's edge. hopBuf (#6985 rung 48) is
        // the breath's ONE remembered press. None are hashed, none ride
        // the wire; a snapshot made before this rung reads them undefined —
        // every read carries a `|| 0` / `!` guard (the (c.sink || 0) precedent).
        hopAir: false, hopCd: 0, aWas: false, hopBuf: 0,
        // #12733: the rocket start's state. rocket is the levelled-thrust
        // clock (seconds left); aRawWas is the raw A memory through the reds
        // (an A held through the reds is not an edge at GO). Like the hop
        // fields: not hashed, never ride the wire; a snapshot made before
        // this rung reads them undefined — every read carries a `|| 0` / `!`
        // guard.
        rocket: 0, aRawWas: false,
    }
}

const RIVALS = [
    { name: 'MAKO', color: 0xff5a3c, skill: 0.985 },
    { name: 'TUNDRA', color: 0xffc233, skill: 0.94 },
]

// #11108 scout r20 — THE CHAMPIONSHIP FIELDS THREE CLASSES. WR64's spine was
// the championship tiers: Normal, Hard and Expert each fielded their own
// field, and the pace climbed with the rung. This port had one field forever
// — the same MAKO/TUNDRA at the same pace every season — so taking the crown
// once ended the cabinet. A tier is a SETUP law, not a play law: it scales
// the rivals' skill and their hulls' speed cap at makeGame. The hero's hull
// is always the base law; the sea tables, the wire and the hash never see the
// tier, so a replay of the same seed at the same tier stays byte-identical.
export const SERIES_TIERS = [
    { key: 'normal', label: 'NORMAL', skill: [0.985, 0.94], top: 1.0 },
    { key: 'hard', label: 'HARD', skill: [1.0, 0.975], top: 1.03 },
    { key: 'expert', label: 'EXPERT', skill: [1.0, 1.0], top: 1.06 },
]

// Point + travel tangent at a signed arc position on the course line.
function pointAtArc(course, arc) {
    const L = course.len
    const a = ((arc % L) + L) % L
    const fi = (a / L) * N_SAMPLE
    const i = Math.floor(fi) % N_SAMPLE
    const j = (i + 1) % N_SAMPLE
    const f = fi - Math.floor(fi)
    const p = course.pts[i], q = course.pts[j]
    const tx = q.x - p.x, tz = q.z - p.z
    const tl = Math.hypot(tx, tz) || 1
    return {
        x: p.x + (q.x - p.x) * f,
        z: p.z + (q.z - p.z) * f,
        tangent: { x: tx / tl, z: tz / tl },
        idx: i,
    }
}

export function makeGame(seed, stage = 'sunny', out = [], tier = 0) {
    const course = buildCourse(seed)
    const sea0 = stage === 'storm' ? stormSea(seed >>> 0, 1) : sunnySea()
    // Grid forms BEHIND the start/finish line (gate 0) so every gate is met in
    // order 0..9 — line up, then everything the lap logic sees is ahead.
    const g0 = course.gates[0].arc
    const spawns = [g0 - 4, g0 - 9, g0 - 14]
    const crafts = [makeCraft(0, 'KAI', 0x2ee6c8, spawns[0], 1)]
    const tierDef = SERIES_TIERS[tier] || SERIES_TIERS[0]
    for (let i = 0; i < RIVALS.length; i++) {
        // #6168 slice 2 THE CUT: a hull struck from the championship never
        // lines up — but every seat keeps its FIXED spawn slot (spawns[i+1]),
        // so the back-half field is the full grid minus the cut hull.
        if (out.includes(i + 1)) continue
        crafts.push(makeCraft(i + 1, RIVALS[i].name, RIVALS[i].color, spawns[i + 1], tierDef.skill[i], tierDef.top))
    }
    // snap spawn positions onto the course line
    for (const c of crafts) {
        const p = pointAtArc(course, c.arc)
        c.x = p.x; c.z = p.z
        c.heading = Math.atan2(p.tangent.x, p.tangent.z)
        c.progIdx = p.idx
        c.progress = c.arc
        c.y = heightAt(c.x, c.z, 0, sea0)
        c.targetArc = g0 > c.progress ? g0 : g0 + course.len
    }
    const gs = {
        tick: 0, t: 0, seed: seed >>> 0, rngS: (seed ^ 0x9e3779b9) >>> 0,
        course, crafts,
        stage,                                  // 'sunny' | 'storm'
        seaCur: sea0,                         // the table the bay rides now (outgoing during a front)
        seaTarget: sea0.map((w) => ({ ...w })), // swell-shift re-rolls land here
        seaWas: stage,                        // the stage seaCur was rolled under (#3348 weather law)
        front: null,                          // live squall front {dx,dz,h,prog,band} | null
        flash: 0, nextFlash: 0,              // storm lightning, sim-owned (seeded)
        rainOn: false,                      // Kai inside the band? drives the rain event (#3191)
        score: 0, done: false, rank: 1,
        rings: null, ringsTaken: 0,         // #10585: the stunt ring line (null = no collectibles)
        pads: buildPads(course), padsTaken: 0, // #11452: the course's boost strips — every race pays them
        startT: 0, lightPhase: 0,           // false-start lights: 3 reds then GO
        jumpArm: false,                     // #6788: the false-start law reads seat pads only while a seat-started race runs
        events: [],
        bumpEp: {},                            // rung 45 (#6894): per-pair contact-episode sink ledger
        attractFlipLap: 0,                  // #3281 bullet 5: one scripted attract flip per lap
        attractFlipArmed: false,           // same — the armed-commit marker, lives across ticks
    }
    if (stage === 'storm') {
        let x = ((seed >>> 0) ^ 0xc0ffee) >>> 0
        x = (x + 0x6d2b79f5) >>> 0
        x = Math.imul(x ^ (x >>> 15), x | 1)
        x ^= x + Math.imul(x ^ (x >>> 7), x | 61)
        gs.nextFlash = 4 + (((x ^ (x >>> 14)) >>> 0) / 4294967296) * 6
    }
    return gs
}

// Keep the unwrapped arc target of the next pending gate (or lap 2's gate 0
// once the set is complete). While the SAME gate is pending its target is
// frozen; only when pending advances does the target step forward (unwrapped
// past any lap already counted), so progress-based skips judge honestly.
function syncTarget(gs, c) {
    const g = gs.course.gates
    const pi = c.judged.findIndex((j) => j === 0)
    const idx = pi >= 0 ? pi : 0
    if (idx === c.targetIdx) return
    c.targetIdx = idx
    let u = g[idx].arc
    while (u <= c.targetArc + 1e-9) u += gs.course.len
    c.targetArc = u
}

// Gate judgement: side = heading × (craft − buoy); RED must read < 0 (buoy on
// the craft's right), YELLOW > 0. Heading from actual velocity when moving.
function judgeGate(gs, c, g, i) {
    const dx = c.x - g.x, dz = c.z - g.z
    const hx = Math.sin(c.heading), hz = Math.cos(c.heading)
    const side = hx * dz - hz * dx
    const want = g.color === 'red' ? -1 : 1
    const clean = side * want > 0
    c.judged[i] = clean ? 1 : -1
    if (clean) {
        c.boost = Math.min(1, c.boost + 0.10)
        c.score += 100 // #3220: every hull banks its own run
        if (c.id === 0) gs.score += 100
        if (c.id === 0 || c.human) gs.events.push({ t: gs.tick, type: 'pass', i, id: c.id })
    } else {
        // rung 41 (#6865): the clip AT the buoy pays the shorter GRAZE choke —
        // the hull reached the gate, it just rode the wrong side. The full skip
        // (below) keeps PENALTY_T: dropping the whole gate stays the dearer miss.
        c.penalty = PENALTY_GRAZE
        c.penCause = 'side'           // #8006: the chip names the rule broken
        c.boost = Math.max(0, c.boost - 0.25)
        if (c.id === 0 || c.human) gs.events.push({ t: gs.tick, type: 'miss', i, id: c.id })
    }
}

// --- rain: the squall as a field, not a wallpaper (#3191, weather law #3348) --
// Rain is the WEATHER OF THE SEA you ride — never of "the stage flag" and never
// of the incoming table alone. A point carries the outgoing sea's weather and
// the incoming sea's weather cross-faded by the SAME frontW the sea mix and the
// shader ride, so rain ≡ sea ≡ drawn holds at every point of the bay:
//   • deep STORM, no front up ⇒ whole bay is weather (1)
//   • SUNNY ⇒ always dry (0)
//   • storm→storm re-roll ⇒ wet on BOTH sides of the front (both tables are
//     storm) — the squall never snaps off at GO and back at mid-lap;
//   • a flip (sunny↔storm) rides IN with the front, not at the stage flip:
//     ahead of it the old weather holds, behind it the new one has arrived.
// `gs.seaWas` records the stage the outgoing table was rolled under (#3348).
export function rainAt(gs, x, z) {
    const now = gs.stage === 'storm' ? 1 : 0
    if (!gs.front) return now
    const was = gs.seaWas === undefined ? now : (gs.seaWas === 'storm' ? 1 : 0)
    const w = frontW(x, z, gs.front)
    return was + (now - was) * w
}
// The squall blows along the dominant swell of the sea it carries in — the
// same direction the drawn rain is slanted.
export function windAt(gs) {
    const w = (gs.front ? gs.seaTarget : gs.seaCur)[0]
    return { x: w.dx, z: w.dz }
}
// Seeded gusting without touching the rng stream: phase algebra on gs.t keeps
// replays byte-exact (the rng only carries tricks/lightning).
export function windGust(gs) {
    const s = (gs.seed >>> 0) % 97
    return 0.78 + 0.22 * Math.sin(gs.t * 1.7 + s * 0.64) * Math.sin(gs.t * 0.53 + 1.7)
}

// --- slice 6: THE EXIT — the touchdown law, pure --------------------------------
// No game state, no rng: the landing tick wires this in with one call, and
// tidalcheck §21 pins the exact multiplier bit-for-bit against a hand-copied
// mirror of the constants. q blends the three hull-state axes (commit from
// throttle/brake — post-penalty, so a missed gate also costs the clean exit;
// level from lean; softness from the captured impact); the multiplier keeps
// between EXIT_MIN and EXIT_MAX of the way in.
export function exitQuality(brake, throttle, lean, absorb) {
    const commit = brake ? EXIT_BRAKE : (throttle > 0.5 ? 1 : EXIT_COAST)
    const level = 1 - Math.min(1, Math.abs(lean) / LEAN_MAX)
    return Math.min(1, Math.max(0,
        EXIT_COMMIT * commit + EXIT_LEVEL * level + EXIT_SOFT * (1 - absorb)))
}
export function exitMultiplier(brake, throttle, lean, absorb) {
    return EXIT_MIN + exitQuality(brake, throttle, lean, absorb) * (EXIT_MAX - EXIT_MIN)
}

// --- rung 8: LANDING DISCIPLINE — the approach law, pure -------------------------
// Slice 6 made the splash pay for the hull's state at touchdown; this rung makes
// the PADS know that state is manageable. WR64 canon, the manual's own words:
// "land parallel to the water, gas on." A human reads that; the autopilots
// used to land whatever attitude the air gave them — the trick brake held
// through the landing tick (the 0.2 bail band, and the brake anchor bleeds way
// in the air too), corner throttle sinking under the 0.5 gas band, lean never
// settled. Measured first (9-seed baseline, /tmp/forge/tidal-rung8-baseline):
// the level axis ate the most (avg 0.14–0.23 of 0.35), and most brake landings
// were UNPAID — armed for a flip, landed short of the band, eating the full
// bail for nothing. The law is ONE-SIDED ON PURPOSE the other way: rival-only
// discipline outran the plain head (margins of 5.6–11.2 m on the storm seeds
// vs a ~12–17 m expected gain), so the head learns the same law — a field that
// lands clean is racing, and the win pins prove the course with both pads
// disciplined. Zero rng: every input is state the tick already carries, so the
// wire stream only moves where trajectories move (lockstep stays identical).
export const DISC_GAS = 0.55       // gas floor through descent — the splash reads commit = 1
export const DISC_SETTLE_T = 0.45  // ballistic window: the lean settles to parallel

// Ballistic time to the water under the hull — the SAME front-mixed surface
// stepCraft samples (deterministic in (x, z, t, sea tables, front); no rng).
// Rung 44 (#6892) — THE HONEST CLOCK. The frozen-surface quadratic
// ((vy + √(vy² + 2Gh)) / G) assumes the water holds its current height, but
// launch only ever happens over a FALLING face (surfVy < LAUNCH_VY): the
// surface keeps dropping away under the hull, so the real air outlasts the
// estimate. The census measured the disease — static τ read 0.00–0.34 s on
// the armed-2 airs that had 0.42–0.70 s of actual air, and discHoldCommit
// released every armed pitch commit at its first evaluation ("never held" on
// all 10 of them; BACK FLIP +300 and HANDSTAND 3/3 paid zero across 12 races
// × 3 hulls while flat spins paid 93). So root-find the true crossing
// instead: hull projected on its frozen velocity (heading·speed + rain drift
// — the same law stepCraft integrates), surface re-sampled at the projected
// (x, z, t) with the front advanced at FRONT_SPEED. Walk at DT/2 to the
// FIRST sign change (robust against the surface rising back through the
// path), then bisect inside that step. Measured against recorded air over
// 12 races: median |err| 0.01 s, p90 0.02 s — and the hold replay banks the
// flips the static clock never tried (0 → 4 per 12 races, zero wasted holds).
export function timeToWater(gs, c) {
    const A = gs.seaCur, B = gs.seaTarget, fr = gs.front
    const surf = fr
        ? mixHeight(c.x, c.z, gs.t, A, B, frontW(c.x, c.z, fr))
        : heightAt(c.x, c.z, gs.t, A)
    const h = c.y - surf
    if (h <= 0) return 0
    const wnd = windAt(gs)
    const rain = c.rain || 0
    const drift = rain > 0.02 ? RAIN_PUSH * rain * windGust(gs) : 0
    const vx = Math.sin(c.heading) * c.speed + wnd.x * drift
    const vz = Math.cos(c.heading) * c.speed + wnd.z * drift
    const f = (t) => {
        const ffr = fr ? { dx: fr.dx, dz: fr.dz, h: fr.h, band: fr.band, prog: fr.prog + FRONT_SPEED * t } : null
        const x = c.x + vx * t, z = c.z + vz * t
        const s = ffr
            ? mixHeight(x, z, gs.t + t, A, B, frontW(x, z, ffr))
            : heightAt(x, z, gs.t + t, A)
        return c.y + c.vy * t - 0.5 * G * t * t - s
    }
    const stepT = DT / 2
    for (let t = stepT; t <= 4; t += stepT) {
        if (f(t) <= 0) {
            let a = t - stepT, b = t
            for (let i = 0; i < 30; i++) { const m = (a + b) / 2; if (f(m) > 0) a = m; else b = m }
            return (a + b) / 2
        }
    }
    return 4
}

// Should the trick commit still be held? A flip banks at FLIP_BAND; a handstand
// banks per HAND_STEP chunk to HAND_CAP. The pays are STATE-based (stepCraft
// reads flipAng/hsPaid at the splash), so releasing the brake once the bank is
// made — or once it is unreachable in the remaining air — keeps the trick and
// trades the bail band for the gas band. Holding a commit that cannot pay is
// the worst of both worlds: the measured baseline is full of exactly that.
export function discHoldCommit(c, tau) {
    if (c.trickArmed === 2) {
        // flip: wind time left vs air time left (τ shrinks faster than the wind
        // near the water, so the release is monotone — no flicker)
        return Math.abs(c.flipAng) < FLIP_BAND && tau >= (FLIP_BAND - Math.abs(c.flipAng)) / FLIP_RATE
    }
    if (c.trickArmed === 3) {
        if (c.hsPaid >= HAND_CAP) return false // fully charged — nothing left to bank
        const toVert = Math.max(0, (HAND_VERT - Math.abs(c.flipAng)) / HAND_RATE)
        const toChunk = Math.max(0, (c.hsPaid + 1) * HAND_STEP - c.hsT)
        return tau >= toVert + toChunk
    }
    return false
}

// The approach, as one pure pad-shaping call: release the unreachable/banked
// trick commit, hold the gas through the descent (the flip WIND keeps its
// eased gas — #3280: gas over brake-alone reads handstand), and settle the
// lean to parallel in the final ballistic window. Returns a new pad; the
// caller's object is untouched.
export function landingDiscipline(gs, c, pad) {
    if (!c.airborne) return pad
    const tau = timeToWater(gs, c)
    const falling = c.vy < 0
    let brake = pad.brake
    if (brake && (c.trickArmed === 2 || c.trickArmed === 3)) brake = discHoldCommit(c, tau)
    let throttle = pad.throttle
    const flipWind = brake && c.trickArmed === 2 // brake-alone winding: gas would invert it
    if (falling && !flipWind) throttle = Math.max(throttle, DISC_GAS)
    let steer = pad.steer
    if (falling && tau < DISC_SETTLE_T) steer *= Math.max(0, tau / DISC_SETTLE_T)
    return { throttle, steer, brake, a: pad.a, b: pad.b }
}

// --- rung 7: THE BUMP — the contact law, pure ----------------------------------
// No game state, no rng: bumpPass wires these in per contact tick. `bumpRoles`
// returns who initiates (the rammer) and who absorbs (the target), based on
// which hull is moving toward the other along the contact normal n (a→b).
// `bumpLoss` turns the closing speed into this tick's way-loss: null = graze
// (free), otherwise the absorbed hull pays `sink` and the initiator `toll`,
// both capped at BUMP_MAX.
export function bumpRoles(sa, ha, sb, hb, nx, nz) {
    const pa = sa * (Math.sin(ha) * nx + Math.cos(ha) * nz)   // a's velocity along n
    const pb = sb * (Math.sin(hb) * nx + Math.cos(hb) * nz)   // b's velocity along n
    // a initiates if moving toward b (pa > 0); b initiates if moving toward a (pb < 0)
    const aInitiates = pa > 0
    const bInitiates = pb < 0
    let initiator, absorber, closing
    if (aInitiates && bInitiates) {
        // Both moving toward each other — the faster approach initiates
        const aApproach = pa
        const bApproach = -pb
        if (aApproach >= bApproach) {
            initiator = 'a'; absorber = 'b'; closing = aApproach + bApproach
        } else {
            initiator = 'b'; absorber = 'a'; closing = aApproach + bApproach
        }
    } else if (aInitiates) {
        // Only a is moving toward b
        initiator = 'a'; absorber = 'b'; closing = pa - pb
    } else if (bInitiates) {
        // Only b is moving toward a
        initiator = 'b'; absorber = 'a'; closing = pa - pb
    } else {
        // Neither is moving toward the other — separating, graze
        return { initiator: null, absorber: null, closing: 0 }
    }
    return { initiator, absorber, closing }
}
export function bumpLoss(closing) {
    const impact = Math.min(BUMP_MAX, Math.abs(closing))
    if (impact < BUMP_EPS) return null
    return { impact, sink: BUMP_SINK * impact, toll: BUMP_TOLL * impact }
}
// Rung 45 (#6894): the episode cap, pure — scalars in, no game state, no rng.
// `paid` is the sink this hull pair has already paid THIS contact episode; the
// tick's sink is clamped to the remaining budget (BUMP_EP_SINK - paid). The
// impact and the toll pass through untouched: the rammer always pays, and the
// event still reports the true impact. Once the budget is spent the contact is
// free (still pushed apart) until the pair separates — a bump costs, a shove
// never compounds. Mirrored bit-exact in tidalcheck §slice 7.
export function bumpEpLoss(paid, loss) {
    if (!loss) return null
    const room = Math.max(0, BUMP_EP_SINK - paid)
    return { impact: loss.impact, sink: Math.min(loss.sink, room), toll: loss.toll }
}

// per-craft physics; pad = {throttle 0..1, steer -1..1, brake, a, b}
function stepCraft(gs, c, pad) {
    const g = gs.course.gates

    // --- gates & laps ------------------------------------------------------
    const pr = progressAt(gs.course, c.progIdx, c.progress, c.x, c.z)
    c.progress = pr.s; c.progIdx = pr.idx
    // rung 13 (#6168): the law stops at the finish line. A finished hull's
    // gates never judge again — no phantom laps, no +100 ghosts, no storm
    // re-roll behind the field (measured before: one 90 s settle window banked
    // +2700 phantom points on the hero and re-rolled the sea twice while the
    // field was still racing). progress still runs — the hull is still out
    // there — but nothing judges, counts or pays after `finished`.
    const racing = !c.finished
    // The rollover reset is DEFERRED one tick: the last gate's judgement stays
    // observable at the tick boundary — hash, transition counts, the HUD —
    // exactly like every other gate. It used to be erased inside the same tick
    // that stamped it (measured: gate 9 fired 3× per race, was observable 0×,
    // transition counts read 27/30). Gate 0 arms on the next tick either way,
    // so the race itself is untouched — only the rollover tick's snapshot sees
    // the completed set.
    if (racing && c.judged.every((j) => j !== 0)) c.judged = new Array(N_GATES).fill(0)
    // -1 while frozen (or between the set completing and the deferred reset):
    // the loop's `i !== nextPending` guard then skips every gate.
    const nextPending = racing ? c.judged.findIndex((j) => j === 0) : -1
    for (let i = 0; i < N_GATES; i++) {
        if (c.judged[i] !== 0) continue
        // Only the NEXT gate in order judges — a shortcut across the middle can
        // never pre-judge a gate it physically clipped (rung-2 exploit audit).
        if (i !== nextPending) continue
        const gt = g[i]
        const dx = c.x - gt.x, dz = c.z - gt.z
        const d2 = dx * dx + dz * dz
        // Past the gate line, unjudged ⇒ skipped — by geometry OR by course
        // progress. No lateral corridor: rung 1 let a craft skirt 40 m outside
        // the line unjudged; progress keeps boundary-crawlers honest too.
        const along = gt.tangent.x * dx + gt.tangent.z * dz
        if (d2 < GATE_R * GATE_R) {
            // The side is read at PASSAGE, not at the rim (#6168 rung 12): the
            // hull must reach the buoy's abeam line (along >= 0) before the
            // gate judges — WR64 takes the gate AT the gate. Inside the circle
            // but upstream of the buoy the gate stays armed: a late correction
            // to the clean side still counts (measured: a hull riding 5 cm
            // wrong at the rim read MISS, then passed the buoy 30 cm clean),
            // and a grid spawn inside the radius no longer pre-judges gate 0
            // before GO.
            if (along >= 0) judgeGate(gs, c, gt, i)
            continue
        }
        if (along > SKIP_MARGIN || c.progress > c.targetArc + SKIP_MARGIN) {
            c.judged[i] = -1
            c.penalty = PENALTY_T
            c.penCause = 'skip'       // #8006: dropped gate, not a wrong side
            if (c.id === 0 || c.human) gs.events.push({ t: gs.tick, type: 'miss', i, id: c.id })
        }
    }
    if (racing && c.judged.every((j) => j !== 0)) {
        c.lap += 1
        c.judgedEpoch += 1
        if (c.lap > LAPS && !c.finished) {
            c.finished = true
            c.finishT = gs.t
            // #3220: the podium pays every hull — place bonus + swift-course bonus
            // bank into the hull's own score; hull 0 keeps filling the hero bank.
            const rank = rankAt(gs, c.id)
            c.score += (rank === 1 ? 1500 : rank === 2 ? 900 : 500)
                + Math.max(0, Math.round((240 - c.finishT) * 10)) // swift courses pay
            if (c.id === 0) {
                gs.done = true
                gs.rank = rank
                gs.score += (rank === 1 ? 1500 : rank === 2 ? 900 : 500)
                gs.score += Math.max(0, Math.round((240 - c.finishT) * 10))
                gs.events.push({ t: gs.tick, type: 'finish', rank, id: 0 })
            } else if (c.human) {
                gs.events.push({ t: gs.tick, type: 'finish', rank, id: c.id })
            }
        } else if (c.id === 0 || c.human) {
            gs.events.push({ t: gs.tick, type: 'lap', lap: c.lap, id: c.id })
            // STORM BAY: the swell re-rolls lap to lap (WR64's signature) —
            // rung 3: the new sea rides in behind a squall front. A front still
            // mid-bay completes first (deterministic snap, never two fronts).
            // The weather stays Kai's clock (the world's hero lap) on every box.
            if (c.id === 0 && gs.stage === 'storm') {
                if (gs.front) { gs.seaCur = gs.seaTarget.map((w) => ({ ...w })); gs.front = null }
                gs.seaTarget = stormSea(gs.seed, c.lap)
                gs.seaWas = gs.stage // the outgoing table's weather (#3348): both storm today,
                // honest bookkeeping if a future mode ever re-rolls to a different sky
                gs.front = makeFront(gs.seaTarget, RX + 26, RZ + 26)
                gs.events.push({ t: gs.tick, type: 'swell', lap: c.lap })
            }
        }
        // (the reset that used to live here is deferred to the top of the next
        // tick — rung 13 — so the last gate's judgement stays observable)
    }
    if (racing) syncTarget(gs, c)

    // --- drive ---------------------------------------------------------------
    let cap = c.penalty > 0 ? PENALTY_CAP : 1
    c.penalty = Math.max(0, c.penalty - DT)
    // rung 13 (#6168): the coast is REAL — a finished hull runs a quarter
    // throttle across the show-down. This intent used to sit two lines up and
    // get overwritten by the pad line below (measured: finished hulls kept the
    // pad's full throttle and phantom-raced the gates at speed). vCap already
    // caps a finished hull at 0.7 and boost is off (#3220); steering still
    // answers the pad — the rider watches the field from a coasting ski.
    c.throttle = c.finished ? 0.25 : pad.throttle * cap
    c.steer = pad.steer

    // rung 42 (#6870): THE GATE-SETTLE CONVERGENCE — the wrong-side mirror of the
    // drift law, for the hulls that ride the PLAIN line. Measured disease
    // (probe-tidal-gate3, the live census): gate 3 is the field's top miss hotspot
    // — 65 of the 148 Σ misses (44%) — and they ride the WRONG (outboard) side: the
    // major-axis bulge throws hulls wide upstream and the storm crosswind shoves
    // them further out, so at judgment they sit 5–20 m outboard and still open.
    // The pack already settles (ease slows it, staging re-aims it, the drift law
    // pulls a wide-CORRECT hull back) — and measured, handing the pack THIS too
    // only displaced its misses downstream (gate 3 65→33 but Σ flat, the field
    // crawled to 19 s): the rivals are tuned and a fourth law disturbs them. The
    // head and the rider keep the plain line and arrive wide with nothing steering
    // them back, so THE SETTLE BELONGS TO THEM: any human-ridden hull wrong-side
    // inside the settle window takes a bounded rudder bias toward the correct side
    // — the boat settles onto the line the way the pack's does and the rider FEELS
    // it grab. A nudge, never a re-aim (CONV_B), blind inside CONV_R0 (a hull at the
    // buoy is past the law; the tight wrong-side miss-pins at ~3.6 m never wake it),
    // grounded + un-armed only (the air canon). Zero rng draws: lockstep never moves.
    // #6882: the grab is the one assist the rider cannot see — nothing on the
    // water says it happened. convTell is the receipt: the signed nudge the
    // law just applied (or, when it has not fired, the fading echo of the
    // last one), which the renderer draws as water-side spray on the lean
    // side. Cosmetic ONLY — not in the wire/hash field list, zero rng draws.
    let convFired = false
    if (racing && !c.airborne && c.trickArmed === 0 && (c.id === 0 || c.human)) {
        const ci = c.judged.findIndex((j) => j === 0)
        if (ci >= 0) {
            const cg = g[ci]
            const clat = { x: cg.tangent.z, z: -cg.tangent.x } // left of travel
            const csq = (cg.color === 'red' ? 1 : -1) * ((c.x - cg.x) * clat.x + (c.z - cg.z) * clat.z)
            const cd = Math.hypot(cg.x - c.x, cg.z - c.z)
            if (csq < 0 && cd > CONV_R0 && cd < CONV_R1) {
                const csign = cg.color === 'red' ? 1 : -1 // +steer drives toward the correct side
                c.steer = Math.max(-1, Math.min(1, c.steer + csign * Math.min(CONV_B, CONV_K * -csq)))
                c.convTell = csign * Math.min(CONV_B, CONV_K * -csq)
                convFired = true
            }
        }
    }
    // the tell fades once the window is past or the gate judged, so a receipt
    // decays instead of freezing; ×0.8/tick retires under 0.02 — 13 ticks
    // from CONV_B. Outside every gate above: a hull that finished, went
    // airborne or judged everything must still let the echo die.
    if (!convFired && c.convTell !== 0) {
        c.convTell = c.convTell * 0.8 >= 0.02 ? c.convTell * 0.8 : 0
    }

    c.boosting = pad.b && c.boost > 0 && !c.finished
    const vCap = V_MAX * (c.top || 1) * (c.boosting ? V_BOOST : 1) * (c.finished ? 0.7 : 1)
    if (c.boosting) c.boost = Math.max(0, c.boost - BOOST_DRAIN * DT)

    // rain is terrain (#3191): heavier air, slower top end
    const rain = rainAt(gs, c.x, c.z)
    c.rain = rain

    // #3280 feel law: brake is a 10 m/s² anchor — but the handstand verb is
    // gas+brake (#3276), and THRUST is only 7.5, so holding the commit across
    // the landing dead-stopped the hull at 0 km/h (the drive leg caught it).
    // Under throttle the anchor caps just BELOW the thrust line (0.2 m/s² of
    // net bite): a dual-commit settles at a ~11 km/h crawl, it never anchors a
    // running engine to nothing. Coasting brake (no gas) keeps the full anchor.
    const brake = pad.brake ? (pad.throttle > 0.5 ? Math.min(10, THRUST * pad.throttle - 0.2) : 10) : 0
    // Rung 43 (#6886): sprint opens the throttle. V_THRUST = V_BOOST² lifts the
    // boosted terminal above the 22.44 cap the law claims, so the multiplier is
    // real; the cruise leg (no boost) keeps the measured v_term ≈ 19 exactly.
    // #12733: a rocket start multiplies on top — the WR64 "power level rises
    // up to Max Power", a start-only thrust window, never a cruise change.
    const thrust = THRUST * (c.boosting ? V_THRUST : 1) * ((c.rocket || 0) > 0 ? LAUNCH_MUL : 1)
    c.speed += (thrust * c.throttle - (DRAG + RAIN_DRAG * rain) * c.speed * c.speed - brake) * DT
    if (c.speed > vCap) c.speed = Math.max(vCap, c.speed - 8 * DT) // ease off, don't clip
    if (c.speed < 0) c.speed = 0

    // steering needs way on; lean lags the bar like a skiier's body
    const wantLean = c.steer * LEAN_MAX
    c.lean += (wantLean - c.lean) * Math.min(1, 7 * DT)
    const authority = c.speed / (c.speed + 3.2)
    c.heading += c.steer * TURN_K * authority * (c.airborne ? 0.35 : 1) * DT

    // #3351: the pose windows decay every tick, air or not — pop lives ~0.4 s
    // after a launch, absorb ~0.36 s after a touchdown; a pose that never dies
    // is wallpaper, not a moment.
    c.pop = Math.max(0, c.pop - DT * 2.4)
    c.absorb = Math.max(0, c.absorb - DT * 2.8)
    // slice 6: the exit glow fades ~0.45 s — a moment, not wallpaper
    c.exitQ = Math.max(0, c.exitQ - DT * 2.2)

    // --- hull on the swell ---------------------------------------------------
    // Rung 3: every sample is the front-mixed surface — the outgoing table
    // ahead of the squall, the incoming one behind it. The weights come from
    // the SAME frontW the vertex shader evaluates (seaGLSLFront/frontWeight).
    const old = gs.seaCur, next = gs.seaTarget, fr = gs.front
    const hS = (px, pz) => (fr ? mixHeight(px, pz, gs.t, old, next, frontW(px, pz, fr)) : heightAt(px, pz, gs.t, old))
    const surfY = hS(c.x, c.z)
    const surfVy = fr ? mixVy(c.x, c.z, gs.t, old, next, frontW(c.x, c.z, fr)) : surfaceVy(c.x, c.z, gs.t, old)
    // #10585: the stunt ring line — WR64's points-run collectibles, judged on
    // the course line (never on the drifting mesh, the gate law). The band is
    // honest: a skim or a low hop takes the hoop (it stands ~3 m over the
    // water); a crest fly over it takes nothing.
    if (gs.rings && gs.rings.length && (c.id === 0 || c.human)) {
        const above = c.y - surfY
        if (above > -0.5 && above < 2.6) {
            for (const r of gs.rings) {
                if (r.taken) continue
                const dx = c.x - r.x
                const dz = c.z - r.z
                if (dx * dx + dz * dz > RING_R * RING_R) continue
                r.taken = true
                gs.ringsTaken += 1
                gs.score += RING_PAY
                gs.events.push({ t: gs.tick, type: 'ring', i: r.i, pts: RING_PAY, id: c.id })
            }
        }
    }
    // #11452: the boost pads — the bay pays a burst of its own. A touch
    // charges the sprint meter (the same meter gates and tricks feed) and the
    // strip re-arms after PAD_CD. The pad is WATER: a crest fly over it takes
    // nothing — the ring law's honesty (#10585) carries over. Every hull rides
    // it, the field included; rivals' pads come through rivalPad like any gas.
    if (gs.pads && !c.airborne) {
        for (const pd of gs.pads) {
            if (gs.t - pd.t < PAD_CD) continue
            const dx = c.x - pd.x
            const dz = c.z - pd.z
            if (dx * dx + dz * dz > PAD_R * PAD_R) continue
            pd.t = gs.t
            c.boost = Math.min(1, c.boost + PAD_PAY)
            c.padsTaken += 1
            gs.padsTaken += 1
            gs.events.push({ t: gs.tick, type: 'pad', i: pd.i, id: c.id })
            break
        }
    }
    if (c.airborne) {
        c.airT += DT
        c.vy -= G * DT
        c.y += c.vy * DT
        // #6980 — the skip winds no trick: the INPUT side of the skip law.
        // Rung 47 already refuses to PAY hop air (every pay branch reads
        // `!c.hopAir`); without this gate the wind-up still ran, so holding A
        // through a hop yawed the hull ~225° over its 0.41 s air while paying
        // nothing — the renderer follows c.spin, so the player watched a trick
        // that could never score. A hop is WR64's own verb: the ski winds no
        // tricks in hop air. Send air is untouched — a kicker still winds all
        // of it, and every pinned stream rides autoPad (never A grounded, so
        // hopAir never rises there): the win pins are byte-identical.
        if (!c.hopAir) {
            if (pad.a) c.spin += TRICK_RATE * DT
            if (Math.abs(c.steer) > 0.7) c.rollSpin += Math.sign(c.steer) * BARREL_RATE * DT
            // #3276 — the pitch verbs. Brake alone tips back (a FLIP winds over);
            // brake AND throttle commit harder, nose past vertical — hold it and the
            // handstand pays per inverted chunk (rung 46: 0.16 s each). The air belongs
            // to whichever trick lands (or pays) first: spin/barrel/flip score only on
            // an unclaimed air.
            const up = pad.throttle > 0.5
            // #3280: GRAB — the style half of a pitch trick. The brake bit IS the
            // commit, so the pose hangs off it: brake alone = FLIP grab at the rail,
            // brake+gas = HANDSTAND reach to the bow. Visual state only — scoring,
            // physics and the six-bit wire are untouched (#3244 item 6 law).
            c.grab = pad.brake ? (up ? 'handstand' : 'flip') : 'none'
            if (pad.brake && !up) c.flipAng += FLIP_RATE * DT
            else if (pad.brake && up) {
                c.flipAng -= HAND_RATE * DT
                if (c.flipAng <= -HAND_VERT && !c.hopAir) {
                    c.hsT += DT
                    while (c.hsPaid < HAND_CAP && c.hsT >= (c.hsPaid + 1) * HAND_STEP) {
                        c.hsPaid += 1
                        c.trickClaimed = true
                        c.score += HAND_PAY
                        if (c.id === 0) gs.score += HAND_PAY
                        if (c.id === 0 || c.human) gs.events.push({ t: gs.tick, type: 'handstand', pts: HAND_PAY, n: c.hsPaid, id: c.id })
                        // #3281: a fully-charged handstand (3/3 pays) banks the send's
                        // sprint charge too — like the flip, the hardest commit pays
                        // the meter, not just points (0.34 identical to the flip).
                        if (c.hsPaid === HAND_CAP) c.boost = Math.min(1, c.boost + 0.34)
                    }
                }
            }
        }
        if (c.y <= surfY) {
            // #3351: the sink speed lives only on this line — vy is reset just
            // below (the #3280 lastLand reason). Capture before the wipe: this
            // is how hard the hull actually hit, which is how deep it absorbs.
            c.absorb = Math.min(1, Math.max(0, -c.vy / 6))
            c.airborne = false; c.y = surfY; c.vy = surfVy
            const spun = c.spin >= Math.PI * 2 - 0.6
            const rolled = Math.abs(c.rollSpin) >= Math.PI * 2 - 0.8
            const flipped = Math.abs(c.flipAng) >= FLIP_BAND
            // #6969: every pay below rides `!c.hopAir` — a hop is a skip, not a
            // send, so its air banks no trick, no sprint charge, no hang-time.
            if (!c.hopAir && !c.trickClaimed && flipped) {
                // flip: nose over tail and back — harder than the flat 360, worth more
                c.boost = Math.min(1, c.boost + 0.34)
                c.score += 300
                if (c.id === 0) gs.score += 300
                if (c.id === 0 || c.human) gs.events.push({ t: gs.tick, type: 'flip', id: c.id })
            } else if (!c.hopAir && !c.trickClaimed && spun) {
                c.trickPts = 1
                c.boost = Math.min(1, c.boost + 0.30)
                c.score += 250
                if (c.id === 0) gs.score += 250
                if (c.id === 0 || c.human) gs.events.push({ t: gs.tick, type: 'trick', id: c.id })
            } else if (!c.hopAir && !c.trickClaimed && rolled) {
                // barrel roll: carved hard off a crest, landed clean
                c.boost = Math.min(1, c.boost + 0.22)
                c.score += 200
                if (c.id === 0) gs.score += 200
                if (c.id === 0 || c.human) gs.events.push({ t: gs.tick, type: 'barrel', id: c.id })
            } else if (c.spin > 0.3 && (c.id === 0 || c.human)) {
                gs.events.push({ t: gs.tick, type: 'splashes', id: c.id })
            }
            // the hang-time pays: a landed trick banks its air (rung 3) — an
            // air whose handstand already paid banks its hang-time too (#3276)
            if (!c.hopAir && (spun || rolled || flipped || c.trickClaimed) && (c.id === 0 || c.human)) {
                const airR = Math.round(c.airT * 100) / 100 // what the event reports
                const bonus = Math.min(AIR_BONUS_CAP, Math.round(airR * AIR_BONUS_RATE))
                if (bonus > 0) {
                    c.score += bonus
                    if (c.id === 0) gs.score += bonus
                    gs.events.push({ t: gs.tick, type: 'airbonus', pts: bonus, airT: airR, id: c.id })
                }
            }
            // #3280: the landing remembers WHICH trick paid — the renderer
            // paints the splash from it (a flip sprays corkscrew, a handstand
            // drives a column); mirror the pay order above exactly.
            c.lastLand = c.hopAir ? 'plain'
                : c.hsPaid > 0 ? 'handstand'
                : flipped ? 'flip' : spun ? 'spin' : rolled ? 'barrel' : 'plain'
            c.grab = 'none'
            c.spin = 0
            c.rollSpin = 0
            c.airT = 0
            c.flipAng = 0; c.hsT = 0; c.hsPaid = 0; c.trickClaimed = false
            // #6969: the hop's air is spent — clear the skip flag and start the
            // re-hop cooldown (HOP_CD, one breath of water before the next).
            c.hopAir = false; c.hopCd = HOP_CD
            // slice 6 — THE EXIT: the splash pays for the hull's state at
            // touchdown. Gas held and the hull straight drives out with all its
            // way; a brake bail, a hard lean, or a slammed descent hands the
            // water the difference. `absorb` is the impact captured above;
            // `c.throttle` is post-penalty-cap, so a missed gate also costs the
            // clean-exit commit. Zero rng — the lockstep stream never moves.
            // The cosmetic twin of the multiplier: same inputs, no physics —
            // the renderer/sound read this to paint the drive-out.
            c.exitQ = exitQuality(pad.brake, c.throttle, c.lean, c.absorb)
            c.speed *= exitMultiplier(pad.brake, c.throttle, c.lean, c.absorb)
        }
    } else {
        c.y = surfY
        c.vy = surfVy
        // #6969: the hop cooldown burns on the water — 0.55 s of flat hull
        // before the next hop (set at touchdown, spent here).
        if (c.hopCd > 0) c.hopCd = Math.max(0, c.hopCd - DT)
        // a fast hull over a falling face leaves the bay behind it.
        // rung 21 (#6168): ONE threshold law for both bays. The storm carried a
        // hair higher (-2.35, inferred provenance — "keeps lines rideable",
        // never measured off the sim) that predated the carry-off floor below:
        // when the raw sum could throw the hull DOWN, the bigger storm sea meant
        // more down-throws, so the hair suppressed them to keep lines rideable.
        // With the floor in place the hair only stole air — probe21 (12 seeds ×
        // 2 bays): the band [-2.35, -1.90) held 1758 episodes, 562 stolen (face
        // reversed inside, no launch), 70.3% of the stolen carrying a real-air
        // counterfactual (mean vy 0.58). The 7.5 gate stays: it is structurally
        // benign — speed <= 7.5 over surfVy < -1.90 floors the carry-off at 0
        // anyway, so it blocks level skips, never real air (0 of 4379 blocked).
        if (surfVy < LAUNCH_VY && c.speed > 7.5 && !c.finished) {
            c.airborne = true
            c.airT = 0
            c.flipAng = 0; c.hsT = 0; c.hsPaid = 0; c.trickClaimed = false // every air starts clean
            // rung 20 (#6168): the carry-off law keeps its own promise. The
            // comment below has always said "up, not down", but the raw sum went
            // NEGATIVE on 70.5% of storm launches (mean -0.61, min -4.79): the
            // airborne launch off a kicker inverted into a skip-and-slam in the
            // marquee weather. Floor at exactly 0 — the boundary the comment
            // already promised, no new constant to infer — so a fast hull over a
            // falling face always leaves the water rising-or-level. Measured:
            // storm real-air (>=0.3 s) 5.6% -> 13.9%, down-throws 70.5% -> 0%,
            // storm/sunny launch ratio 1.63 (storm still launches more). Floors
            // above 0 were swept and rejected: 0.5 raises real-air to 25.0% but
            // the extra air-fenced steering (x0.35 authority) makes the plain
            // head miss gates and LOSES the storm win-pin (seeds 1 and 42).
            // rung 22 (#6168): the crest-kick bonus — the storm sends become
            // flip-capable. Rung 21 measured the gap as STRUCTURAL: max storm
            // launch vy 1.40 vs the 2.53 m/s flat-water flip floor (VY_FLIP =
            // FLIP_T*G/2, FLIP_T = FLIP_BAND/FLIP_RATE = 0.517 s of brake-alone
            // air) — the strong tail (speed above the storm knee) was
            // flat-water non-flip. The cure keeps the rung-20 floor BYTE-
            // IDENTICAL and rides an additive kick on the fast tail only:
            // speed above K=13 pops harder (B=0.4 per m/s over the knee; the
            // speed governor caps the bonus near 2.4 u/s — no cap constant to
            // infer). probe23 found the window; probe24's live sweep picked
            // the point: K=12 B=0.4 (207 flip-potential launches) LOSES the
            // storm win-pin #6168 and the >=140 launch floor (137.5); K=13
            // B=0.5 drops launches to 135.3 — under the floor. K=13 B=0.4
            // holds EVERY pin (win 6/6+6/6, launches 147.6, ratio 2.33,
            // down-throws 0%) and lifts storm flip-capable air 14.9% -> 17.4%
            // (12 seeds), max air 1.38 -> 1.45 s — and repairs the anatomy
            // loss (#2026: 11/12 -> 12/12).
            c.vy = Math.max(0, surfVy * 0.85 + c.speed * 0.20) + Math.max(0, c.speed - 13) * 0.4 + Math.min(Math.max(0, -(surfVy * 0.85 + c.speed * 0.20)), Math.max(0, LAUNCH_VY - surfVy) * 1.00) // carry off the crest: up, not down — shortfall-capped deficit (#6168 rung 25)
            // #3351: the push the rider springs from is the CREST KICK — how
            // much faster than the falling face the hull leaves it (vy alone is
            // often negative: launch means the water dropped out faster still).
            // rung 38 (#6808): the pop grades on that spring instead of saturating
            // on every launch — chatter sits at the floor, honest air climbs the
            // band, and the rising-edge sound (pop >= 0.3) fires only at vy >= 1.68.
            c.pop = Math.max(POP_FLOOR, Math.min(1, Math.max(0, (c.vy - POP_LO) / (POP_HI - POP_LO))))
            if (c.id === 0 || c.human) gs.events.push({ t: gs.tick, type: 'air', id: c.id })
        } else if (gs.lightPhase >= 1 && !c.finished && pad.a && !c.aWas && (c.hopCd || 0) > 0) {
            // #6985 rung 48: THE BREATH REMEMBERS ONE PRESS. The breath used
            // to EAT a press that landed inside it — the rider who tapped A
            // the instant the hull touched (the most natural timing there is)
            // got a dead button and the hop only came if they happened to
            // press again after the full 0.55 s. One slot, no timer, no new
            // constant: a grounded GO-gated press edge inside the breath
            // stores itself (a later press replaces — the breath remembers
            // ONE press, not two) and fires when the water is ready. Air
            // presses belong to the air: this branch never runs airborne
            // (spin/trick inputs are not hop inputs), and the reds never arm
            // (false-start law). hopBuf joins hopAir/hopCd/aWas: not hashed,
            // never rides the wire — autoPad/rivalPad stay grounded, so no
            // baseline stream ever sees it.
            c.hopBuf = 1
        } else if (gs.lightPhase >= 1 && !c.finished && ((pad.a && !c.aWas) || (c.hopBuf || 0) > 0) && (c.hopCd || 0) <= 0) {
            // #6969: THE HOP — WR64's second water verb. Edge-triggered (one
            // hop per press: `aWas`), GO-gated (`lightPhase >= 1`), on the
            // HOP_CD breath. The air is a SKIP, not a send: `hopAir` rides the
            // whole pay chain at touchdown (no trick, no charge, no hang-time —
            // they all read `!c.hopAir`). The kicker launch keeps priority: a
            // fast hull over a falling face sends higher than a hop ever will.
            // #6985: a press stored in the breath fires here too — same hop,
            // same law, just no longer eaten.
            c.airborne = true
            c.airT = 0
            c.flipAng = 0; c.hsT = 0; c.hsPaid = 0; c.trickClaimed = false
            c.hopAir = true
            c.hopBuf = 0
            c.vy = HOP_VY
            c.pop = POP_FLOOR
            if (c.id === 0 || c.human) gs.events.push({ t: gs.tick, type: 'hop', id: c.id })
        }
    }
    // attitude: pitch from the slope along the heading, roll from lean+beam slope
    const e = 1.4
    const fx = Math.sin(c.heading), fz = Math.cos(c.heading)
    const ahead = hS(c.x + fx * e, c.z + fz * e)
    const astern = hS(c.x - fx * e, c.z - fz * e)
    // #6301 item 2: the grade the hull rides, kept as a field so the voice and
    // the cam can read it — the SAME chord the slope couple below pulls on
    // (+ = water climbs ahead). Cosmetic: stateHash never sees it, and the
    // (c.slope || 0) guards carry snapshots made before this field existed.
    c.slope = (ahead - astern) / (2 * e)
    const wantPitch = -Math.atan2(ahead - astern, 2 * e)
    c.pitch += (wantPitch - c.pitch) * Math.min(1, 6 * DT)
    const bx = Math.cos(c.heading), bz = -Math.sin(c.heading)
    const beam = hS(c.x + bx * e, c.z + bz * e) - hS(c.x - bx * e, c.z - bz * e)
    const wantRoll = c.lean + Math.atan2(beam, 2 * e)
    c.roll += (wantRoll - c.roll) * Math.min(1, 6 * DT)

    // ---- the sea pushes back (slice 4) --------------------------------------
    // The water's own gradient pulls the hull: downhill gains, uphill loses.
    // Same samples the attitude rides, so the hull feels what it looks at.
    // Airborne hulls are free; the countdown grid must not creep before GO.
    if (!c.airborne && gs.lightPhase >= 1) {
        const slope = (ahead - astern) / (2 * e) // + = water climbs ahead
        c.speed += -G * slope * SLOPE_COUPLE * DT
        // way-on through a turn scrubs speed — lean is hull attitude, not the bar
        c.speed -= (Math.abs(c.lean) / LEAN_MAX) * SCRUB * c.speed * DT
        if (c.speed < 0) c.speed = 0
    }
    // Trough bite: a hull sitting in a deep trough drops toward the water —
    // the WR64 trough look. A memory, not a pose: it decays every tick, and
    // it is cosmetic — stateHash mixes only x/z/speed/rain/lap/judged/
    // airborne/spin/rollSpin, so the referee never sees it. The (c.sink || 0)
    // guard also carries snapshots made before this field existed.
    const trough = (ahead + astern) / 2 - surfY
    const sinkTarget = !c.airborne && gs.lightPhase >= 1 && trough > 0.02
        ? Math.min(1, trough * SINK_GAIN) : 0
    c.sink = Math.max(sinkTarget, (c.sink || 0) - DT * SINK_DECAY)

    // integrate position on the surface plane — plus the squall's shove: the
    // hull drifts world-space along the wind, so holding the bar lets the
    // gust walk you off the racing line; counter-steering pays (#3191)
    if (rain > 0.02) {
        const wnd = windAt(gs)
        const drift = RAIN_PUSH * rain * windGust(gs)
        c.x += (fx * c.speed + wnd.x * drift) * DT
        c.z += (fz * c.speed + wnd.z * drift) * DT
    } else {
        c.x += fx * c.speed * DT
        c.z += fz * c.speed * DT
    }

    // bay bounds — an honest wall of the headland; rung 11: it SKIMS (#6168).
    // Clamp first (the bay stays bounded), then scrub only what the hit is
    // worth: `into` is the nose component along the outward bank normal, so a
    // glancing contact (into ≈ cos 70° ≈ 0.34) pays a third of the head-on
    // scrub and keeps its way, and the heading rolls toward the tangent of
    // travel until the nose lies along the shore — then into ≤ 0 and the
    // scrub stops entirely. The old flat ×0.90/tick anchored every incidence
    // at ~4 km/h nose-first forever (measured: 12 s+ of crawl, 6 s to escape).
    const rr = (c.x / (RX + 26)) ** 2 + (c.z / (RZ + 26)) ** 2
    if (rr > 1) {
        const s = 1 / Math.sqrt(rr)
        c.x *= s; c.z *= s
        const a = RX + 26, b = RZ + 26
        let nx = c.x / (a * a), nz = c.z / (b * b)
        const nl = Math.hypot(nx, nz) || 1
        nx /= nl; nz /= nl
        const fx = Math.sin(c.heading), fz = Math.cos(c.heading)
        const into = fx * nx + fz * nz          // >0: the nose still points into the bank
        if (into > 0) {
            // #11774 scout r27: the grind is a RATE, not a per-tick factor — the
            // same scrub at the 60 Hz tick, honest if DT ever moves. And the
            // throttle floor: a hull pressed into the bank with gas held grinds
            // down to BANK_FLOOR and no lower — a grinding hull, never a stuck
            // ski (measured pre-fix: 1.4-4.9 m/s crawls under full throttle on
            // both desktop keys and the phone stick). Coasting still pays the
            // whole scrub: the floor is the engine's authority, not a wall.
            c.speed *= Math.max(0, 1 - WALL_GRIND * into * DT)
            // Floor keys the player's raw finger (pad), not post-penalty-cap
            // throttle: a graze penalty (cap 0.35) must not switch off the one
            // protection against the stuck ski.
            if (pad.throttle > 0.5 && c.speed < BANK_FLOOR) c.speed = BANK_FLOOR
            // ellipse tangent at the contact, signed toward the current travel
            let tx = nz, tz = -nx
            if (fx * tx + fz * tz < 0) { tx = -tx; tz = -tz }
            const want = Math.atan2(tx, tz)
            let d = want - c.heading
            while (d > Math.PI) d -= Math.PI * 2
            while (d < -Math.PI) d += Math.PI * 2
            c.heading += Math.sign(d) * Math.min(Math.abs(d), SKIM_RATE * into * DT)
        }
    }
    // #6969: the pad's A edge is consumed at the end of the tick — every read
    // above (spin, hop) saw the press; the next tick starts from the release.
    c.aWas = !!pad.a
}

// --- slice 5: reading the sea --------------------------------------------------
// The water gradient the hull LOOKS AT — not the chord it rides (that is the
// attitude block's): a speed-scaled look-ahead telling the pad how steep the
// sea is that the hull is about to fall into (or climb). Sampled with the
// SAME front-mixed sampler the attitude rides (drawn ≡ ridden), pure in
// (gs, c) — zero rng draws, so the lockstep stream never moves.
export function readSea(gs, c) {
    const old = gs.seaCur, next = gs.seaTarget, fr = gs.front
    const hS = (px, pz) => (fr ? mixHeight(px, pz, gs.t, old, next, frontW(px, pz, fr)) : heightAt(px, pz, gs.t, old))
    const look = READ_LOOK + READ_SPEED * c.speed
    const back = look * READ_BACK
    const fx = Math.sin(c.heading), fz = Math.cos(c.heading)
    return (hS(c.x + fx * look, c.z + fz * look) - hS(c.x - fx * back, c.z - fz * back)) / (look + back)
}

// --- slice 6: the fall line ------------------------------------------------------
// Where the water wants to go: the 2-D gradient of the same front-mixed height
// field the attitude rides, sampled on the x/z axes at ±PUSH_E, negated (water
// falls DOWN-gradient) and returned as a heading in the fx = sin / fz = cos
// convention. Pure in (gs, c) — zero rng draws, like readSea.
export function readFall(gs, c) {
    const old = gs.seaCur, next = gs.seaTarget, fr = gs.front
    const hS = (px, pz) => (fr ? mixHeight(px, pz, gs.t, old, next, frontW(px, pz, fr)) : heightAt(px, pz, gs.t, old))
    const e = PUSH_E
    const hx = (hS(c.x + e, c.z) - hS(c.x - e, c.z)) / (2 * e)
    const hz = (hS(c.x, c.z + e) - hS(c.x, c.z - e)) / (2 * e)
    return Math.atan2(-hx, -hz)
}

// --- rung 51: the rival's trough read ------------------------------------------
// The shape of a skip, pure: how far the water falls into the dip ahead of the
// hull (drop) and climbs again past it (rise). Zero rng draws — the same
// front-mixed sample readSea/readFall ride, so the lockstep stream never
// moves. Exported and pinned bit-exact against an independent water.js
// re-derivation, the way the read laws are.
export function readTrough(gs, c) {
    const look = HOP_SEE + HOP_SEE_V * c.speed
    const far = look + HOP_FAR
    const fx = Math.sin(c.heading), fz = Math.cos(c.heading)
    const old = gs.seaCur, next = gs.seaTarget, fr = gs.front
    const hS = (px, pz) => (fr ? mixHeight(px, pz, gs.t, old, next, frontW(px, pz, fr)) : heightAt(px, pz, gs.t, old))
    const h0 = hS(c.x, c.z)
    const h1 = hS(c.x + fx * look, c.z + fz * look)
    const h2 = hS(c.x + fx * far, c.z + fz * far)
    return { drop: h0 - h1, rise: h2 - h1 }
}

// --- rivals: waypoint autopilot over the SAME rules ---------------------------
// Exported for the harness: the read law is pinned exactly on the pad itself
// (slice 5), the way the series law is pinned on series.js.
export function rivalPad(gs, c) {
    const g = gs.course.gates
    let i = c.judged.findIndex((j) => j === 0)
    if (i < 0) i = 0
    const gt = g[i]
    // aim at the correct side of the buoy: red ⇒ pass left of it, yellow right.
    // Rung 3: each rival keeps its own lateral line (MAKO tight and inside,
    // TUNDRA wider) — the pack reads as racing lines, not a conga.
    const lat = { x: gt.tangent.z, z: -gt.tangent.x } // left of travel
    const off = (gt.color === 'red' ? 1 : -1) * (c.id === 1 ? 2.3 : 3.6)
    // rung 15: the staging law — wrong side, 20–55 m out, grounded, the aim
    // point moves upstream of the buoy on a doubled offset so the hull squares
    // up before the judgment point (the constants carry the measurement; the
    // plain target owns the aim inside STAGE_R0 / beyond STAGE_R1 / airborne /
    // on the correct side). Rival-only — the head keeps the plain line.
    let tx = gt.x + lat.x * off, tz = gt.z + lat.z * off
    {
        const stD = Math.hypot(gt.x - c.x, gt.z - c.z)
        const stCorr = (gt.color === 'red' ? 1 : -1) * ((c.x - gt.x) * lat.x + (c.z - gt.z) * lat.z)
        if (stCorr < 0 && stD > STAGE_R0 && stD < STAGE_R1 && !c.airborne) {
            tx = gt.x - gt.tangent.x * STAGE_UP + lat.x * off * STAGE_X
            tz = gt.z - gt.tangent.z * STAGE_UP + lat.z * off * STAGE_X
        }
    }
    const want = Math.atan2(tx - c.x, tz - c.z)
    let d = want - c.heading
    while (d > Math.PI) d -= Math.PI * 2
    while (d < -Math.PI) d += Math.PI * 2
    let steer = Math.max(-1, Math.min(1, d / 0.55))
    // slice 5: reading the sea — the pack answers the push. Downhill ahead the
    // sea is about to pay the hull in speed (scrub expensive at that speed):
    // straighten and harvest. One-sided ON PURPOSE — the amplify-on-climbs
    // half cut a rival into the hero's bump bubble (seed 7 sunny: contact at
    // 2.4 m, ×0.985/tick grind, 17 → 6.7 m/s, never re-launches); straighten
    // alone keeps the harvest and never tightens a line into the pack.
    // Skill scales the read — the tunable ceiling.
    const strain = Math.min(0, Math.max(-1, readSea(gs, c) / READ_REF))
    steer = Math.max(-1, Math.min(1, steer * (1 + strain * READ_GAIN * c.skill)))
    // slice 6: awareness of the push — a grounded rival leans onto the fall line
    // it already reads and surfs the drop. Skill is the ceiling: only the top of
    // the pack (skill > PUSH_SKILL) leans, and the lean ramps in with the
    // ceiling above it, so TUNDRA barely nods where MAKO commits. Grounded only
    // (no board in the air to ride), and strain < 0 only — on a climb the
    // one-sided strain is exactly 0 and the law sleeps. The lean is signed by
    // the wrapped error to the fall line and scaled by how hard the sea pushes.
    if (!c.airborne && strain < 0 && c.skill > PUSH_SKILL) {
        let fd = readFall(gs, c) - c.heading
        while (fd > Math.PI) fd -= Math.PI * 2
        while (fd < -Math.PI) fd += Math.PI * 2
        const ceil = Math.min(1, Math.max(0, (c.skill - PUSH_SKILL) / (1 - PUSH_SKILL)))
        steer = Math.max(-1, Math.min(1, steer + ((fd * PUSH_GAIN) * -strain) * ceil))
    }
    // skill decides throttle discipline in the turns and when to send it
    const corner = Math.abs(d) > 0.5 && c.speed > 11 ? 0.55 : 1
    let throttle = corner * c.skill + (gs.t > 3 ? 0.02 * (rand(gs) - 0.5) : 0)
    // tricks on big air: a seeded maybe, held for the whole air pocket —
    // armed 1 spins flat, armed 2 tips a back-flip on the brake (#3276),
    // armed 3 holds the rail inverted — brake+gas, the handstand verb (#3281).
    // One extra seeded draw at arm time only; both sides of the wire roll the
    // same stream, so lockstep stays identical.
    let a = false
    let brake = false
    if (c.airborne) { a = c.trickArmed === 1; brake = c.trickArmed === 2 || c.trickArmed === 3 }
    // #3280: armed 2 is FLIP intent — but skills hold gas ≥0.94 in the air,
    // and the commit law reads brake+gas as a HANDSTAND. Without easing the
    // throttle, every "flip" armed here actually inverted (68 handstand pays
    // across six seeds, zero flips — the pin caught it). A flipping CPU lifts
    // off the gas so the nose can wind over the tail, like the human verb.
    // #3281: armed 3 is the mirror — intent is to hold, so the gas stays on:
    // the brake+gas commit IS the handstand.
    if (brake && c.trickArmed === 2) throttle = Math.min(throttle, 0.4)
    if (!c.airborne && c.vy < -1.2 && rand(gs) < 0.004) {
        const armRoll = rand(gs)
        c.trickArmed = armRoll < 0.45 ? 2 : armRoll < 0.70 ? 3 : 1
    }
    if (!c.airborne && c.vy > 0) c.trickArmed = 0
    // rung 14 (#6168): the gate-approach easing law — wrong side, close and
    // fast, the hull eases off the gas so the corner lift can settle the line
    // BEFORE the judgment point (the measured disease: hulls arrive wide off a
    // crest, ride full rudder, never converge). The ease sleeps below
    // SQ_EASE_V — shed the excess speed once, never crawl. Grounded +
    // un-armed only; zero rng draws (the lockstep stream never moves here).
    const dGate = Math.hypot(gt.x - c.x, gt.z - c.z)
    const sqLat = (c.x - gt.x) * lat.x + (c.z - gt.z) * lat.z
    const sqCorrect = (gt.color === 'red' ? 1 : -1) * sqLat
    if (!c.airborne && c.trickArmed === 0 && dGate < SQ_EASE_R
        && sqCorrect < 0 && c.speed > SQ_EASE_V) {
        throttle = Math.min(throttle, SQ_EASE_F)
    }
    // rung 17: the drift-derivative convergence — wide AND widening, grounded +
    // un-armed (the air canon fences it, rung 8; same fence timing as the ease).
    // widen is the hull's own velocity on the correct-side axis: +steer drives
    // the velocity toward +lat, so the bias pushes −sideSign against the drift.
    // One-sided ON PURPOSE — a converging hull (widen ≤ 0) is already fixing
    // itself and gets no law; the bias releases as the widening stops, so the
    // hull returns to its plain line instead of a new approach angle (V3).
    if (!c.airborne && c.trickArmed === 0 && dGate < DRIFT_R
        && sqCorrect > DRIFT_W) {
        const drSign = gt.color === 'red' ? 1 : -1
        const widen = c.speed * drSign * (Math.sin(c.heading) * lat.x + Math.cos(c.heading) * lat.z)
        if (widen > 0) steer = Math.max(-1, Math.min(1, steer - drSign * Math.min(DRIFT_B, DRIFT_K * widen)))
    }
    // rung 51 (#7041): rival hop discipline — the field comes alive. A grounded,
    // unarmed rival on a straight skips the TROUGH ahead (#6972 backlog item 2):
    // the player's own verb (#6969) through the SAME sim law — the edge, the GO
    // gate, the HOP_CD breath and the hopAir pay gate ride unchanged, and the
    // wind-up gate (#6980) already keeps hop air quiet. The read is pure
    // (readTrough, zero rng draws); the straight is the boost condition's own
    // |d| < 0.25 signal; the fences are rungs 14/17's (grounded, unarmed,
    // un-finished, breath over — a press inside the breath never arms hopBuf).
    // Measured (10 win-pin runs): 7–13 hops/rival/race, hero P1 on every seed,
    // progress ratios untouched — the send stays the rival's marquee air.
    if (!c.airborne && c.trickArmed === 0 && !c.finished && (c.hopCd || 0) <= 0
        && Math.abs(d) < 0.25) {
        const tr = readTrough(gs, c)
        if (tr.drop > HOP_DIP && tr.rise > HOP_RISE) a = true
    }
    const b = c.boost > 0.5 && Math.abs(d) < 0.25 && !c.finished
    // rung 8: the approach law — release/bank the trick commit, gas through the
    // descent, lean settled to parallel before the splash (the manual's canon).
    return landingDiscipline(gs, c, { throttle: Math.min(1, throttle), steer, brake, a, b })
}

// --- the attract/check autopilot (drives slot 0 — Kai) ------------------------
// Same head as the rivals, tuned to Kai at full skill: it proves the course is
// drivable and the harness can WIN the race headless.
// --- the attract autopilot: one scripted flip per lap (#3281 bullet 5) ------
// autoPad stays pure — it wins the pinned headless races (P1 on every seed,
// both bays) and nothing else. The attract PREVIEW only wraps it: one committed
// BACK FLIP per lap (brake alone, gas eased — the flip commit), so the menu
// screen advertises the five air verbs without ever touching the harness stream.
export function attractPad(gs) {
    const pad = autoPad(gs)
    const c = gs.crafts[0]
    if (!c.airborne) {
        // landed (or never launched): the committed flip of the lap is done
        gs.attractFlipArmed = false
        return pad
    }
    if (c.vy > 0 && gs.attractFlipLap !== c.lap) {
        // fresh launch, new lap: commit the scripted flip — but persist it
        // through the air, or autoPad re-running every tick would erase the
        // brake mid-flip and the advertised trick never lands
        gs.attractFlipLap = c.lap
        gs.attractFlipArmed = true
    }
    if (gs.attractFlipArmed) {
        pad.brake = true
        pad.a = false // no flat-spin competing with the flip commit
        pad.throttle = Math.min(pad.throttle, 0.4) // flip commit = brake alone
    }
    return pad
}

export function autoPad(gs) {
    const c = gs.crafts[0]
    const g = gs.course.gates
    let i = c.judged.findIndex((j) => j === 0)
    if (i < 0) i = 0
    const gt = g[i]
    const lat = { x: gt.tangent.z, z: -gt.tangent.x } // left of travel
    const off = gt.color === 'red' ? 2.2 : -2.2
    const tx = gt.x + lat.x * off, tz = gt.z + lat.z * off
    const want = Math.atan2(tx - c.x, tz - c.z)
    let d = want - c.heading
    while (d > Math.PI) d -= Math.PI * 2
    while (d < -Math.PI) d += Math.PI * 2
    const steer = Math.max(-1, Math.min(1, d / 0.5))
    // No sea-read here: slice 5's read is a RIVAL law (the pack compensating
    // the ocean). The harness head keeps the plain baseline line, so the win
    // pins prove the course, not the law — and the attract preview inherits
    // the unchanged head through the wrap.
    const throttle = Math.abs(d) > 0.55 && c.speed > 12 ? 0.5 : 1
    // tricks are the point: flat-spin in clean air, barrel-roll on carved crests
    const a = c.airborne && Math.abs(steer) < 0.5
    const b = c.boost > 0.3 && Math.abs(d) < 0.25 && !c.finished
    // rung 8: the head learns the same law as the field (measured, not assumed —
    // a rival-only discipline outran the plain head on the storm seeds). The
    // harness head never brakes, so this is the gas floor + the lean settle.
    return landingDiscipline(gs, c, { throttle, steer, brake: false, a, b })
}

export function rankAt(gs, id) {
    const order = [...gs.crafts].sort((a, b) => {
        if (a.finished && b.finished) return a.finishT - b.finishT
        if (a.finished) return -1
        if (b.finished) return 1
        return b.progress - a.progress
    })
    return order.findIndex((c) => c.id === id) + 1
}

// FIELD RESULT (#7342): the book at the hero's line. WR64 books the race for
// the WHOLE field at the line — the finish order is the race — but the solo
// RACE over screen booked the hero alone: where MAKO and TUNDRA were stood
// invisible. This is rankAt's own law widened to every hull, pure over the
// sim's existing state: finished hulls first by finishT (seat tie-break, the
// podiumRows idiom), hulls still on the water by progress — with NO invented
// times (t stays null until the hull crosses; the sheet reads their lap
// instead). The shell captures it at the hero's finish tick and freezes it —
// the field races on behind the over screen, the book at the line does not.
// Presentation only: nothing here enters the referee hash, and it writes
// nothing (the sort rides a copy).
export function fieldRows(gs) {
    return [...gs.crafts]
        .sort((a, b) => {
            if (a.finished !== b.finished) return a.finished ? -1 : 1
            if (a.finished) return (a.finishT - b.finishT) || (a.id - b.id)
            return (b.progress - a.progress) || (a.id - b.id)
        })
        .map((c, i) => ({
            rank: i + 1,
            id: c.id,
            name: c.name,
            you: c.id === 0,
            finished: c.finished,
            t: c.finished ? c.finishT : null,
            score: c.score,
            lap: c.lap,
        }))
}

// rival-vs-rival and rival-vs-player proximity: spark, shove, noise.
// Rung 7 — THE BUMP: the sticky `speed *= 0.985` grind is gone. A contact now
// pays by the law: the positional push stays, and the impact follows the
// closing speed along the contact normal (bumpRoles/bumpLoss). Graze or
// separating contact pays nothing but the push; ramming pays in m/s, once per
// fire, scaled by the pair's role. Rung 45 (#6894): the sink is clamped to the
// pair's remaining episode budget (bumpEpLoss) — a bump costs, a shove never
// compounds. The ledger (gs.bumpEp) is per-pair cumulative sink for the open
// episode; a pair that separates this tick drops its entry (the episode ended),
// a graze tick keeps it alive (contact continues, budget persists). It never
// enters the referee hash. The throttled 'bump' SFX event carries a `capped`
// flag (QA #6907, item 1): true when this tick's hit landed with the episode
// budget spent — the hit still lands (push separates, the rammer pays toll)
// but the victim pays nothing, and the shell swaps in a distinct capped-hit
// voice so "shoved, no damage" reads as the rule, not a bug. The numeric
// 'bumpLaw' event still carries the full attribution for measurement.
function bumpPass(gs) {
    const cs = gs.crafts
    if (!gs.bumpEp) gs.bumpEp = {}
    const live = {}
    for (let i = 0; i < cs.length; i++) {
        for (let j = i + 1; j < cs.length; j++) {
            const a = cs[i], b = cs[j]
            const dx = b.x - a.x, dz = b.z - a.z
            const d2 = dx * dx + dz * dz
            if (d2 < BUMP_R * BUMP_R && d2 > 0.0001) {
                const key = i * 16 + j
                const d = Math.sqrt(d2), nx = dx / d, nz = dz / d
                const push = (BUMP_R - d) * BUMP_PUSH
                a.x -= nx * push; a.z -= nz * push
                b.x += nx * push; b.z += nz * push
                const roles = bumpRoles(a.speed, a.heading, b.speed, b.heading, nx, nz)
                const loss = roles.initiator ? bumpLoss(roles.closing) : null
                let cappedHere = false // QA #6907: did this tick's hit land with the budget spent?
                if (loss) {
                    const init = roles.initiator === 'a' ? a : b
                    const abs = roles.absorber === 'a' ? a : b
                    const paid = gs.bumpEp[key] || 0
                    const capped = bumpEpLoss(paid, loss)
                    if (capped.sink === 0) cappedHere = true // the contact is free — the shove pays nothing
                    live[key] = paid + capped.sink
                    init.speed = Math.max(0, init.speed - capped.toll)
                    abs.speed = Math.max(0, abs.speed - capped.sink)
                    gs.events.push({ t: gs.tick, type: 'bumpLaw', a: a.id, b: b.id, j: capped.impact, sink: capped.sink, toll: capped.toll, sinkId: abs.id, tollId: init.id, d })
                } else {
                    // graze / separating: the episode continues but pays nothing —
                    // keep the budget alive so a free tick can't reset the cap
                    live[key] = gs.bumpEp[key] || 0
                    // QA #6907: a graze on a SPENT budget still reads free — the
                    // capped flag is sticky for the episode, not per paying hit,
                    // so the dull voice tracks the economy's state, not its ticks.
                    if ((gs.bumpEp[key] || 0) >= BUMP_EP_SINK - 1e-9) cappedHere = true
                }
                a.hits += 1; b.hits += 1
                if (gs.tick % 12 === 0) {
                    if (a.id === 0 || b.id === 0) gs.events.push({ t: gs.tick, type: 'bump', id: 0, capped: cappedHere })
                    const h = a.human && a.id !== 0 ? a : (b.human && b.id !== 0 ? b : null)
                    if (h) gs.events.push({ t: gs.tick, type: 'bump', id: h.id, capped: cappedHere })
                }
            }
        }
    }
    gs.bumpEp = live // pairs not touching this tick: their episode ended
}

// --- one world tick -------------------------------------------------------------
// seatPads (#3220): { hullId: pad } for HUMAN seats beyond Kai. A human hull
// consumes exactly the pad every box received on the wire — and its autopilot
// is SKIPPED entirely (no rivalPad rng draw here on any box, so the shared
// stream stays byte-identical room-wide). Absent/undefined = the seat is CPU.
export function step(gs, padIn, seatPads) {
    gs.events = []
    const NO = { throttle: 0, steer: 0, brake: false, a: false, b: false }
    // false-start lights: 1.4 s of reds, then GO. The reds hold the boats —
    // and since rung 36 (#6788) they are a LAW: a seat's throttle held
    // through them is marked and pays the choke at GO. No more theater.
    gs.lightPhase = gs.t < GO_T ? gs.t / GO_T : 1
    const gatesOpen = gs.lightPhase >= 1

    // Rung 3: no more whole-bay blend. A live squall front advances at
    // FRONT_SPEED; hull sampling (stepCraft) and the shader (front uniforms)
    // both read gs.front, so drawn ≡ ridden across the transition. When the
    // band clears the far side, the incoming table becomes the current one.
    if (gs.front) {
        gs.front.prog += FRONT_SPEED * DT
        if (gs.front.prog >= 2 * gs.front.h + gs.front.band) {
            gs.seaCur = gs.seaTarget.map((w) => ({ ...w }))
            gs.front = null
            gs.events.push({ t: gs.tick, type: 'frontDone' })
        }
    }
    if (gs.stage === 'storm') {
        gs.nextFlash -= DT
        if (gs.nextFlash <= 0) {
            gs.flash = 1
            gs.events.push({ t: gs.tick, type: 'flash' })
            gs.nextFlash = 5 + rand(gs) * 9
        }
        gs.flash = Math.max(0, gs.flash - DT * 3.2)
    }

    // #11452: THE TOW — WR64's pack racing. A hull sitting in a rival's wake
    // (behind them, inside the lateral band, on the water) is pulled forward:
    // the wake is real water movement, not contact relief. Contact still
    // shoves and bills exactly as the rung-7 law (#6168) rules it — the tow
    // window is wider than BUMP_R, so a towed hull is pulled while the bump
    // law keeps punishing the strike itself. Flying hulls tow nothing and tow
    // nothing; finished hulls coast untouched. Zero rng draws — the lockstep
    // stream stands still. The pull lands before integration, so this tick's
    // speed carries it.
    for (const f of gs.crafts) {
        if (f.finished || f.airborne) { f.tow = 0; continue }
        const fx = Math.sin(f.heading), fz = Math.cos(f.heading)
        let pull = 0
        for (const l of gs.crafts) {
            if (l === f || l.finished || l.airborne) continue
            const dx = l.x - f.x, dz = l.z - f.z
            const fwd = dx * fx + dz * fz
            if (fwd < 2 || fwd > TOW_R) continue
            const lat = Math.abs(dx * fz - dz * fx)
            if (lat > TOW_LAT) continue
            pull += TOW_K * (1 - lat / TOW_LAT) * (1 - fwd / (2 * TOW_R))
        }
        f.tow = Math.min(pull, TOW_CAP)
        f.speed += f.tow * DT
    }

    gs.crafts.forEach((c, idx) => {
        const pad = c.id === 0
            ? (gatesOpen ? padIn : NO)
            : (c.human
                ? (gatesOpen && seatPads && seatPads[c.id] ? seatPads[c.id] : NO)
                : (gatesOpen ? rivalPad(gs, c) : NO))
        // #6788 rung 36: the false-start law. The reds hold the boats, but
        // the seat's raw throttle is still in hand — past JUMP_TH it is a
        // jump, and at the first GO tick the mark pays the choke through the
        // existing penalty machinery (the HUD chip lights for free). Id 0
        // reads the pad this box was fed; wire seats read their own stamped
        // bytes. Synced bits only: zero rng draws, lockstep-safe.
        if (gs.jumpArm && !gatesOpen && !c.jumped) {
            const raw = c.id === 0 ? padIn : (c.human && seatPads ? seatPads[c.id] : null)
            if (raw && raw.throttle > JUMP_TH) c.jumped = true
        }
        // #12733: the rocket start — the rewarded half of the lights. A raw A
        // edge inside the window after GO on a hull that did not jump levels
        // the engine; the press is consumed so it cannot also hop. The raw A
        // memory tracks through the reds so a HOLD is not an edge at GO (its
        // old law — the GO hop — stands). Synced bits only: zero rng draws,
        // lockstep-safe. Autopilots read no pre-GO pad and are never levelled.
        // Runs BEFORE the jump pay box: the pay clears c.jumped on the GO
        // tick, and a jumper must never be levelled — the guard reads the
        // mark while the mark still lives.
        if (gs.jumpArm) {
            const raw = c.id === 0 ? padIn : (c.human && seatPads ? seatPads[c.id] : null)
            const rawA = !!(raw && raw.a)
            const aEdge = rawA && !c.aRawWas
            c.aRawWas = rawA
            if (aEdge && gatesOpen && !c.jumped && (c.rocket || 0) <= 0 && gs.t <= GO_T + ROCKET_W) {
                c.rocket = LAUNCH_T
                c.aWas = true // consumed: the hop edge stays disarmed this press
                gs.events.push({ t: gs.tick, type: 'rocket', id: c.id })
            }
        }
        if ((c.rocket || 0) > 0) c.rocket = Math.max(0, c.rocket - DT)
        if (c.jumped && gatesOpen) {
            c.jumped = false
            c.penalty = Math.max(c.penalty, JUMP_T)
            c.penCause = 'jump'       // #8006: the pop's rule, on the chip too
            gs.events.push({ t: gs.tick, type: 'jump', id: c.id })
        }
        pad.throttle = Math.max(0, Math.min(1, pad.throttle))
        pad.steer = Math.max(-1, Math.min(1, pad.steer))
        stepCraft(gs, c, pad)
        void idx
    })
    bumpPass(gs)

    // crossing the band edge answers with an event (#3191) — the shell turns it
    // into the wind sweep; hysteresis at 0.5 keeps it from chattering
    const kaiOn = gs.crafts[0].rain >= 0.5
    if (kaiOn !== gs.rainOn) {
        gs.rainOn = kaiOn
        gs.events.push({ t: gs.tick, type: 'rain', on: kaiOn, id: 0 })
    }
    // #3220: a wire rider sits in their own weather — the squall edge fires for
    // the hull a human is actually riding, not just the bay's hero.
    for (const c of gs.crafts) {
        if (c.id === 0 || !c.human) continue
        const on = c.rain >= 0.5
        if (on !== c.rainOn) {
            c.rainOn = on
            gs.events.push({ t: gs.tick, type: 'rain', on, id: c.id })
        }
    }

    gs.rank = rankAt(gs, 0)
    gs.score = Math.max(gs.score, 0)
    gs.t += DT
    gs.tick += 1
    return gs
}

// #3281 — the pose the rider reads off the pitch verbs themselves (pure, no
// sim state of its own): 'hold' deep nose-down (the inverted handstand), 'flip'
// a real wind-over (a back-flip), 'air' airborne with no pitch verb in force,
// 'land' on the deck. The shell poses from this; the harness pins it like any
// other state-out. Rendering never invents a pose the sim didn't pay for.
export function airPose(c) {
    if (!c.airborne) return 'land'
    if (c.flipAng <= -HAND_VERT) return 'hold'
    if (Math.abs(c.flipAng) > 0.45) return 'flip'
    return 'air'
}

// --- state / hash for the contract and checks -----------------------------------
export function stateOf(gs) {
    const p = gs.crafts[0]
    return {
        tick: gs.tick, score: gs.score, done: gs.done, seed: gs.seed,
        rings: gs.ringsTaken || 0,          // #10585: rings banked this run
        pads: p.padsTaken || 0,            // #11452: boost strips touched this run
        tow: Math.round((p.tow || 0) * 100) / 100, // #11452: this tick's wake pull (cosmetic)
        t: Math.round(gs.t * 100) / 100,
        lap: Math.min(p.lap, LAPS), rank: gs.rank,
        speed: Math.round(p.speed * 100) / 100,
        rain: Math.round(p.rain * 100) / 100,  // squall at Kai's hull (#3191)
        boost: Math.round(p.boost * 100) / 100,
        airborne: p.airborne, penalty: p.penalty > 0,
        // #8006: the chip's rule name — '' while no burn is lit (cosmetic,
        // never hashed; the HUD maps it to the alarm string)
        penCause: p.penalty > 0 ? p.penCause : '',
        // #3276 trick state for harness/HUD: pitch radians this air + handstand pays
        flip: Math.round(p.flipAng * 100) / 100, hsPaid: p.hsPaid,
        // #3280: grab pose + what the last landing paid (cosmetic, wire-free)
        grab: p.grab, land: p.lastLand,
        // #3351: takeoff-pop / touchdown-absorb window strengths (cosmetic)
        pop: Math.round(p.pop * 100) / 100, absorb: Math.round(p.absorb * 100) / 100,
        // slice 4: trough-sink window strength (cosmetic, never hashed)
        sink: Math.round((p.sink || 0) * 100) / 100,
        // #6301 item 2: the chord grade the hull rides (cosmetic, never hashed)
        slope: Math.round((p.slope || 0) * 100) / 100,
        // slice 6: last-exit quality (cosmetic, never hashed)
        exitQ: Math.round((p.exitQ || 0) * 100) / 100,
        stage: gs.stage,
        // swell as KAI feels it: front-mixed dominant amplitude at the hull
        swell: Math.round((gs.seaCur[0].amp + (gs.seaTarget[0].amp - gs.seaCur[0].amp) * frontW(gs.crafts[0].x, gs.crafts[0].z, gs.front)) * 100) / 100,
        frontPct: gs.front ? Math.round(Math.min(1, gs.front.prog / (2 * gs.front.h + gs.front.band)) * 100) : 0,
        flash: gs.flash > 0,
        hash: stateHash(gs),
    }
}

export function stateHash(gs) {
    let h = 0x811c9dc5
    const mix = (n) => {
        h ^= n & 0xff; h = Math.imul(h, 0x01000193) >>> 0
        h ^= (n >>> 8) & 0xff; h = Math.imul(h, 0x01000193) >>> 0
        h ^= (n >>> 16) & 0xff; h = Math.imul(h, 0x01000193) >>> 0
        h ^= (n >>> 24) & 0xff; h = Math.imul(h, 0x01000193) >>> 0
    }
    mix(gs.tick); mix(gs.score >>> 0)
    mix(gs.stage === 'storm' ? 1 : 0)
    for (const w of gs.seaCur) { mix(Math.round(w.amp * 100)); mix(Math.round(w.len * 100)); mix(Math.round(w.phase * 100)) }
    for (const w of gs.seaTarget) { mix(Math.round(w.amp * 100)); mix(Math.round(w.len * 100)) }
    mix(gs.front ? Math.round(gs.front.prog * 100) : -1)
    mix(Math.round(gs.flash * 100))
    for (const c of gs.crafts) {
        mix(Math.round(c.x * 100)); mix(Math.round(c.z * 100)); mix(Math.round(c.speed * 50))
        mix(Math.round(c.rain * 100))
        mix(c.padsTaken | 0)               // #11452: the pad law rides the hash surface
        mix(c.lap); mix(c.judged.reduce((a, j) => a * 3 + j + 1, 0) >>> 0)
        mix(c.airborne ? 1 : 0); mix(Math.round(c.spin * 100)); mix(Math.round(c.rollSpin * 100))
    }
    mix(gs.rngS)
    return h >>> 0
}

// WAVES is re-exported so the check can pin the CPU/GLSL shared table shape.
export { WAVES }
