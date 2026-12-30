// GRIND CITY — the whole game as step(state, input) at 60 Hz.
// Pure + seeded: zero Math.random, every sim random derives from state.rng.
// The renderer and grindcheck import this SAME file — the ridden park IS the
// drawn park (park.js is the single surface).

// #8161 — the ground the sim rides reads the seam law (park.js
// groundHeightAt/groundGradAt): the plaza's field west of the seam — every
// plaza sample stays on parkHeight/gradAt, byte-identical — and the district's
// own field east of it, so the east stage rides the terrain it now draws.
// #8161 — the GATE: EAST_BOUND + DISTRICT_SEAT open the east branch's cards
// onto the district's own ground and bound (the plaza's clamp and seat never
// move — plaza runs stay byte-identical).
import { groundHeightAt, groundGradAt, RAILS, LETTERS, lettersAt, GAP, BOUND, EAST_BOUND, DISTRICT_SEAT, PARK2, PARK3, PARK4, PARK5, PARK6, PARK7, QUARRY_SEAT, QUARRY_BOUND, COMMONS_SEAT, COMMONS_BOUND, LOT_SEAT, LOT_BOUND, TERMINAL_SEAT, TERMINAL_BOUND, YARDS_SEAT, YARDS_BOUND, PARK8, CREST_SEAT, CREST_BOUND, PARK9, PARK9_SEAT, PARK9_BOUND, PARK10, PARK10_SEAT, PARK10_BOUND, PARK11, PARK11_SEAT, PARK11_BOUND, PARK12, PARK12_SEAT, PARK12_BOUND, PARK13, PARK13_SEAT, PARK13_BOUND, GEMS, GEM_PTS, SECRET, railClosest, railAt, railLen, overVoid, wallFieldHeight } from './park.js'
import { STAGES, OBJ_TARGETS, STAGE_BONUS, clampStage } from './levels.js'

// #8161 — THE GATE LAW: the east branch's cards ride the merged world east to
// the district's own edge (PARK2.x1); every other stage keeps the plaza's
// clamp (±BOUND — inside the seam, so the plaza never samples the district).
// The stage is the pack's own field (slice 7), so the law survives resume;
// junk stages fall back to the plaza through clampStage.
// #7770 — the law grows a third park: the quarry's cards ride east to the
// quarry's own edge (PARK3.x1), past the tram corridor and into the pit.
// One map, one lookup — the data lives with the field it gates (park.js).
const X_HI_OF = { [PARK2.key]: EAST_BOUND, [PARK3.key]: QUARRY_BOUND, [PARK4.key]: COMMONS_BOUND, [PARK5.key]: LOT_BOUND, [PARK6.key]: TERMINAL_BOUND, [PARK7.key]: YARDS_BOUND, [PARK8.key]: CREST_BOUND, [PARK9.key]: PARK9_BOUND, [PARK10.key]: PARK10_BOUND, [PARK11.key]: PARK11_BOUND, [PARK12.key]: PARK12_BOUND, [PARK13.key]: PARK13_BOUND }
const xHiOf = (stage) => X_HI_OF[STAGES[clampStage(stage)].park] ?? BOUND
// #10936 — the park box the RIDER clamps to, exported as the lens' own clamp:
// the camera law (#4316, "never leaves the park") ends at the ring when the
// chase offset trails OUT at a clamp corner and the frame dies in the curb.
// The box is the one place the sim and the cabinet read the same bounds.
export const parkBoxOf = (stage) => ({ xLo: -BOUND, xHi: xHiOf(stage), zLo: -BOUND, zHi: BOUND })

export const G = 9.8 * 1.35     // game gravity (snappier than real) — #4316: exported so the
                                // camera's landing projection is the SAME parabola land() rides
export const MAXV = 14.0              // m/s ground speed ceiling — #8520: 11.5 → 14.0. Jon's third momentum report ("still not fast enough … think more momentum to skate faster"), measured: lines cruise 5.0–8.0 and every small hill in the park stops a cruise rider (plaza: all 35 small hills need 6.6–8.65 m/s). The #7800 hold (12.5 knocked the v2/v5 TIP-lease arms <1 m off) ships WITH this slice's route re-tune — the attract lines re-pin here. music.js ROLL_TOP mirrors this by name.
// an inherent cruise floor: gentle ground never hard-sticks. A rider that
// decays toward a standstill on flat keeps a little roll — a flat plaza
// should never read as a permanently stuck bike (#3406). Only tops up slow
// riders; a fast line is untouched and the slope dead-stop law is untouched.
// #8520: 2.2 → 6.5 — the floor IS the cruise now. Measured: the lines cruised
// 5.0–8.0, a stalled rider crawled at 0.5 and the trap chains (0.5 m rises
// re-stopping it) cost a median 17.6 s per stall; the issue asks "no normal
// line ends in a stall". At 6.5 the floor lifts a stalled rider straight back
// to cruise (recovery: median 4.5 s, zero never-recovered, vs 17.6 s / 117
// before) and the lines' measured cruise (8.2) crests the small hills they
// actually meet — the stall census is zero on every plaza card. CROUCH_MIN 7.0
// sits above it, so the long-crouch fork (drive OR hold, never both) is real.
export const CRUISE_MIN = 6.5
export const TURN = 2.35      // base steer rad/s at low speed (exported: the searcher mirrors the sim's own turn quantity — slice 33 burn)
export const PUMP_GAIN = 3.2          // m/s added per pump frame-ish ON HILL GRADE — #8520: the pump was the dead zone (it fired above slope 0.18 and paid 1.15 against gravity ≥ 2.38 — a pump could never climb anything). Two tiers keep the earned-line doctrine intact: hill grade (terrain gradient gm ≤ PUMP_HILL_SLOPE 0.30 — banks, roll-offs, the gentle half of a bowl) pumps at 3.2 and out-climbs relieved gravity to the flat gate, so a slow rider walks a hill over holding B; the transition tier (gm > 0.30 — the quarterpipe face, the crown, the pipe) keeps the OLD 1.15 law, because the roof gate is a design law: "a pumped fast line crests onto the deck … a 6 m/s shuffle never crests — the line must be earned". The tier reads gm, not the heading's projected slope: a rider crabbing ACROSS a steep wall (projected 0.29, gm 0.71) would otherwise find a pump sweet spot and climb any wall diagonally — measured on the roof's south face. Domains stay disjoint (pump needs slope > 0.18, push needs gm < 0.18).
export const PUMP_TRANS_GAIN = 1.15   // the old pump law, kept verbatim above the hill tier — the roof's earned gate rides it
export const PUMP_HILL_SLOPE = 0.30   // m/m — the tier edge: TRANS_MIN's own value, so "hill grade" and "not a transition yet" are the same number
// #3941 slice 29 — PUSH OFF (#3406: "need more inherent momentum. i kinda
// stall out."). The plaza was a speed sink: pump needs a transition the plazas
// don't have, so any line crossing a flat decayed toward the CRUISE_MIN crawl.
// The fix is a verb, not a physics loosening: on FLAT (gm < 0.18) a held
// crouch is a kick-push. The domains are disjoint by construction — pump needs
// slope > 0.18 and |slope| ≤ gm, so one crouch is never both. Rate-limited
// like the pump, the slice-20 roll wink rides it, capped at PUSH_CAP (nobody
// kicks efficiently at speed). Slice 31 ships the OTHER half of #3406 — the
// inherent carry: ROLL halves (0.045 → 0.0225). Flat ground now keeps speed
// instead of leaking it, so a line that touches no verb still arrives at the
// next feature with momentum. The thinking attract rides this physics too: its
// value law re-grounded in the same slice (letter futures at their true share,
// soft-landing debt, the widened horizon, proof==execution) — see the "Soft
// landings" section in README. CARVE rides as the honest residual there —
// loosening both bleeds at once re-rolls the pipe lines past what one slice
// can honestly re-prove. #3941 slice 33 spends that residual: CARVE halves.
export const ROLL = 0.012             // rolling resistance, fraction/s (halved — #3406 inherent momentum, slice 31; #7800: 0.0225 -> 0.015 — "lines keep it": the flat carry cut a third, a coast from 8 m/s keeps ~6.89 at 10 s vs 6.39; #8322: 0.015 -> 0.012 — Jon's "you still stall too quickly": the flat coast from cruise 6.5 runs 70.9 s -> 88.5 s to the crawl floor, measured by scripts/gcstall.mjs. #8520 fold: main's 0.012 rides this branch's hill-relief band below)
// HILL RELIEF (#8520) — the hill-grade band rides its own slope gravity. The
// measured law: a climb costs v²/2 ≥ G·Δh, so at cruise 6.5 the park's ceiling
// was 1.60 m — and EVERY small hill is taller (plaza: 35 small hills, Δh ≤ 3 m,
// need 6.6–8.65; the v5 cruise line stalled on a 2.73 m bowl wall entered at
// 6.46 and the dead-stop law rolled it back to the bottom). The fix is a band,
// not a discount: |slope| ≤ HILL_SLOPE (hill grade — banks, roll-offs, bowl
// walls, the crest shoulder; the steep half of the transition band and every
// wall keep the full law) integrates slope gravity at HILL_KEEP, in BOTH
// directions — the band stays energy-conserving, so a slope gives back exactly
// what it took and speed carried into a hill carries over it. Above the band
// (transitions, pipe faces, walls) nothing changes. The band edge also closes
// the crawl dead zone: the pump's hill tier (3.2) out-climbs relieved gravity
// across the whole tier (≤ 2.18 at the 0.30 edge) and push (2.0) out-climbs
// the flat gate's full width (≤ 1.31 at 0.18), so a slow rider walks a hill
// over with a push or two instead of sliding back.
export const HILL_KEEP = 0.55         // slope-gravity factor inside the hill band (both directions — conserved)
export const HILL_SLOPE = 0.55        // m/m — the band edge: bowl walls ride ≤ 0.54; TRANS_MIN 0.30's gentle half is in-band, the steep half and every wall ≥ 0.55 keep full G
// ── FLAT COAST (#9575 — the feel clip's bar: almost no input at line speed) ──
// Jon's complaint, three times over: "you still stall too quickly and it's hard
// to get going fast again" — and the director's measurement on this issue: on
// the flats the line must hold the pump through every flat band or it dies (the
// zero-input coast from 9.6 ran to the cruise floor in ~3 s on the plaza's
// graded ground). THPS's roll physics coast; ours taxed. The fix is a band, not
// a loosening: on FLAT (gm < 0.18 — the sim's own flat gate) with a QUIET board
// (no steer, no B — the rider is not working; a held ↓ rides the same scaling,
// multiplied by `keep`, so the committed posture can never pay MORE than the
// bare board), the parasitic ROLL loss scales toward zero as speed enters the
// cruise band: zero at and below COAST_TOP (the README's own band top — lines
// cruise 5.0–8.0), ramping to the FULL old law across COAST_RAMP above it.
// Honest by construction: the law only ever SHRINKS a loss term (multiplicative,
// ≤ 1) — no `s.speed +=`, no new state, MAXV untouched; above the band the old
// pull still exists (a pumped line still settles toward cruise, and the pump
// still beats it on the transitions), any verb — steer, pump, push — is work
// and pays the full law, and the slope-gravity honesty laws (HILL_KEEP, the
// dead-stop escape) are untouched: hills still cost. Crouch gains speed (the
// pump, the push fork); it is no longer the PRICE of keeping it.
export const COAST_TOP = 8.0          // m/s — the cruise band's top: at and below it a quiet board's ROLL is zero
export const COAST_RAMP = 2.0         // m/s wide — above COAST_TOP the full ROLL ramps back in across this width
// #3941 slice 33 — THE CARVE IS A BRAKE, NOT A PARKING METER. 0.10 was picked
// before slice 31's carry existed; measured, it burned 4.37 m/s off the witness
// line and 2.41 off the pipe leg alone — a tax on merely steering a line, while
// real carving brakes on PURPOSE (a skater slashes across the deck to kill
// speed). Halved, exactly slice 31's one-factor-per-slice precedent: held hard
// steering still bleeds speed at |turn|·speed — the brake survives, the pipe
// line keeps its momentum (both pins bank the same tricks and finish 68/66
// ticks earlier). Exported: the searcher's value law prices the scrub in the
// sim's own units (search.js burnOwe).
export const CARVE = 0.05      // carve drag per |turn|·speed (halved — #3406 carve residual, slice 33)
export const PUSH_GAIN = 2.0          // m/s per second of kick-push — history 1.0 → 1.3 (#7800 "pushing pays more"; pump is 1.15 — pumping a transition is still stronger than kicking flat ground) → 1.5 (#8322: Jon's "hard to get going fast again": the stall-to-cruise kick runs 3.5 s -> 3.0 s and stall-to-cap-edge 4.67 s -> 4.0 s, measured by scripts/gcstall.mjs) → 2.0 (#8520). "Let pushing reach them quickly": measured 0 → 11.0 in 2.4 s (the floor lifts the stalled rider to 6.5 first, then the kick pays the rest; the old law's 0 → 8.0 took 4.7 s), and on the flats the push now out-climbs relieved gravity across the flat gate's full width (2.0 vs ≤ 1.31 at 0.18), closing the dead zone's lower half.
export const PUSH_CAP = 11.0   // m/s ceiling of a standing push — 6.5 → 8.0 (#7800: the kick feeds the wider band under the new ceiling) → 11.0 (#8520: "Raise cruise and the cap substantially" — the push band now reaches past the new cruise; lines measure 8.2, the floor is 6.5). CROUCH_MIN 7.0 stays inside it, so the long-crouch fork is still real. (exported: the cabinet's push sfx reads the same number the sim gates by)
// ── THE LONG CROUCH (#3941 slice 139) ──────────────────────────────────────
// Slices 31 and 33 took the plaza's parasitic drag down for everyone (#3406's
// "inherent momentum"). This slice hands the REST of it to the rider as a verb:
// hold ↓ on a fast flat and the board commits low — the two losses (CARVE burn
// and ROLL) are multiplied by ONE factor, CROUCH_KEEP. That is the whole law,
// and it is honest by construction: there is no `s.speed +=` anywhere in the
// verb, so a crouch can never add a metre per second, can never outrun MAXV,
// and has no bank/forfeit ledger to keep — unlike the manual rung (slice 135),
// the only exit kick in the game, it is untouched here.
// What the posture COSTS is physics, not a tax bolted on: committed low, the
// trucks are loaded and the board tracks WIDE (CROUCH_STEER). And the one climb
// this domain can meet — the push, the other flat-ground verb — is forfeited:
// the legs hold the pose or they drive, never both (CROUCH_MIN sits INSIDE the
// push band, below PUSH_CAP, so the fork is real and reachable, and above the
// cap the crouch is the only verb left: exactly the stretch of ground where the
// kick gives up and #3406's stall used to live). The pump is a transition verb
// (slope > 0.18 ⇒ gm ≥ 0.18 ⇒ this gate is structurally shut there), so the
// crouch never touches a pump line — that is why the pipe pins stand.
export const CROUCH_KEEP = 0.35   // the two drag losses × this while committed
export const CROUCH_STEER = 0.55  // steering authority × this — low and steady tracks wide
export const CROUCH_MIN = 7.0     // m/s — inside the push band, so driving and holding are a real fork; #8520: 5.5 → 7.0 to stay ABOVE the new cruise floor (CRUISE_MIN 6.5 < CROUCH_MIN < PUSH_CAP 11 — the slice-139 ordering law)
const OLLIE_VY = 4.6
// WALL PLANT (#3941 slice 35 — the walls get a verb): drive INTO a steep wall
// and press A. The board plants and converts the CLIMB you were carrying
// (speed·slope, the sim's own vertical quantity) into pop — an ollie only
// keeps 0.16·speed. The gate is steeper than any carve (0.70 m/m; the pipe
// walls and the south quarterpipe reach the TRANS top 1.60, while the kicker
// faces the bot pops run far below), so the attract's lip ollies stay ollies.
export const PLANT_SLOPE = 0.70  // m/m — steeper than a carve holds: the wall takes the board
export const PLANT_SPEED = 3.0   // m/s — you drive into a wall; a crawl is not a plant
export const PLANT_GAIN = 0.9    // share of the climb momentum (speed·slope) converted into extra pop
// #3941 slice 49 — the plant stops costing a leg (#3406's fourth factor after
// push s29 / carry s31 / carve s33). Slice 47/48's honest gap named the stall
// verbatim: the westbound drain after the bowl plant runs 3.4–5 m/s because the
// plant spends 55 % of the ride for its height (README slice 47/48). Real rock
// n' roll pays the exit back: the lip throws you onto the transition and you
// ride away with it. The height stays bought — PLANT_GAIN (speed·slope into pop)
// is untouched — but the landing now keeps 55 % of the horizontal drive. Measured
// on the searched line, five seeds: the plant-landing dip lifts 2.00 → 2.45 m/s,
// the drain leg's ground mean 4.68 → 4.86, and the whole line finishes 2584 →
// 2504 ticks with the bank (score, tricks, letters) byte-identical — momentum
// shows up as time, exactly slice 33's doctrine. The drain law (grindcheck)
// pins all three so a KEEP walked back goes red.
export const PLANT_KEEP = 0.55   // horizontal drive surviving the plant — the height is bought with the ride, the roll is kept
// THE WALL HOLDS ITS LINE (#9011 — the #8820 wall-carry's named future): the
// bearing wall is a wall, not a slope. The grounded follow has no slope limit
// (speed decay only), so a CLOSED notch's ridge was crawlable across — the
// face climbed everywhere, land() never firing inside the band. The wall's own
// field answers at both contacts (the grounded follow and the landing snap):
// at or above this line, and the wall IS the ground at the contact (never
// max()'d over by the mezzanine's slab, the kicker's face or any other field),
// the board bails into the wall — the tumble the ground already owns — instead
// of riding up it. 1.5 = half the ridge: the sill's own ramp peaks at field
// 0.5 (WINDOW6.sill), three times under the line, so the open notch's floor
// route never hears the law (variant 3's roll-through stays byte-identical),
// and the closed notch's body crosses it mid-face. A splice that raises the
// sill to the ridge (or zeroes the window) makes the sill the body — the law
// reads the field, so it answers the splice without knowing it happened.
export const WALL_BODY_H = 1.5   // m — the wall field's own height at which the ridge is the body: the board eats it
// ROOF-CREST PLANT (#3941 slice 52 — the lip gets its own law): the south
// quarterpipe's crown is a smoothstep squared, so its grade FALLS below
// PLANT_SLOPE from z ≈ 13.2 — the very shoulder under the coping, where a
// real skater stabs the board into the transition and rockets off the roof
// line. The old law called that press an ollie (vy ≈ 4.6 + 0.16·speed) — the
// crest's honest reward had no verb. The crest gate keeps the plant's energy
// law (climb = speed·slope → vy, height bought, slice 35) but replaces the
// steepness requirement with the roof's own geography: the band under K1's
// coping (x −30…−6, z 13.2…14.35) and a minimum grade that still proves you
// drive INTO the lip (0.30 m/m — a deck cruise is ~0 and stays an ollie).
// The lip pays its roll back harder than the full wall (CREST_KEEP 0.70 vs
// PLANT_KEEP 0.55): the board never scrapes up the face — you stab the
// shoulder and the coping throws you along the roof, which is the whole point
// of the second line. The searched line is untouched BY CONSTRUCTION: its QP
// press sits at z ≈ 11.5 with slope 0.72 (old plant branch, tested first;
// the crest gate only speaks where slope < PLANT_SLOPE), and the post-plant
// crawl over the crest runs ≤ 1.8 m/s — below even the plant's own drive
// floor, so no searched press ever sees this window.
export const CREST_Z0 = 13.2     // m — where the crown's grade drops under PLANT_SLOPE
export const CREST_Z1 = 14.35    // m — the coping line (rail z = 14.3) plus a hair
export const CREST_X0 = -30.0    // m — the roof deck's honest x-band (wall band −32…−4 minus its fades)
export const CREST_X1 = -6.0
export const CREST_SLOPE = 0.30  // m/m — proof of drive into the lip; flatter is a cruise, not a plant
export const CREST_KEEP = 0.70   // the lip takes less roll than the full wall — the reward for cresting with speed
const GRIND_LL = 0.6          // latch radius, metres
// #8520/#8648 A — the catch window rides the momentum: 0.42 → 0.52. The faster
// spot pop throws its apex at 1.19 m over the stair rail's 0.72 top (Jon:
// "widen the rail's catch window a little so the higher ollie lands back
// inside it"); 0.52 puts the window top at 1.24 — the apex inside it with the
// same near-apex margin the old window gave the old pop. Every other rail keeps
// the symmetric window; the reach never grows sideways (GRIND_LL) or down
// (only `lip` rails get LIP_DOWN).
const GRIND_DY = 0.52         // latch vertical tolerance
// #3941 slice 28 — THE LIP CATCHES: a lip rail (kind 'rail' flagged `lip`) sits
// a mount-height above the deck it caps, so its top was the hard edge of the
// apex window — you could only catch it at ollie apex, never by rolling the deck
// under it. Extra downward reach on lip rails lets a board on the capped deck
// (or dropping onto it) drop the trucks onto the lip and ride it.
const LIP_DOWN = 0.30         // m of extra downward latch reach for lip rails
const CHAIN_BANK_T = 0.6      // s of clean riding that commits a combo
const MANUAL_GRACE = 0.34     // s after landing a manual press still counts (#9490: the ~20-frame THPS1 buffer — 0.34 measures 20 frames at a 6.7 ms boundary margin; 1/3 sat ON the boundary)
const RUN_TIME = 120
const FREE_TIME = 300
export const SCORE_GOAL = 1200

// Rail vocabulary (#3289): grabs on grinds + coping stalls.
const GRAB_COMMIT_T = 0.30    // s a rail grab must be held before it pays
const STALL_COMMIT_T = 0.30   // s a stall must be held before it pays
const STALL_MAX_T = 4         // s auto-pop cap (like the manual's 5 s)
const STALL_BAIL = 1.15       // balance meter limit — tighter than a grind's 1
// #10530 (squad slice — lane mini): THE BLUNT PIVOT — the grind's second
// change verb (the bill's "a trick change mid-grind … a blunt pivot"): one ↑
// on a live grind turns the deck across the steel into the blunt presentation.
// PIVOT_KICK is the stake — the turn unsettles the balance meter by one
// drift-second (the seeded drift's own scale), AWAY from center: correct it
// (steer) or wash (|bal|>1 bails, the law untouched). PIVOT_RAMP_T is the
// sweep the art wears — the deck turns across the rail in a fifth of a
// second, readable, not a teleport (the deck's turn channel is otherwise raw: born
// with the name, constant while the board slides).
export const PIVOT_KICK = 0.25
export const PIVOT_RAMP_T = 0.2
const LIP_LL = 0.9            // m lateral reach of a coping lip
const LIP_DY = 0.75           // m vertical reach — coping sits ~0.7 above decks

// RIG WINK (#3941 slice 20 — paid kit earns it): THPS1's create-a-pro made
// bought kit your stat sheet; our shelf pays the same honour in winks —
// small, capped numbers the cabinet hands in as plain RUNG units. The sim
// never hears about brands, prices or the till: `rig` is four numbers, and
// zero on every unit (the born-wearing default) leaves the plaza exactly as
// slice 19 shipped it — every bot line, pin and witness stays byte-identical.
export const RIG_POP = 0.05     // m/s of ollie lift per paid deck rung (the crown: +0.40)
export const RIG_ROLL = 0.04    // pump-gain fraction per paid skate rung (top skates: +16%)
export const RIG_LAND = 4       // degrees of landing margin per paid pad rung (full kit: +16°)
export const RIG_SAVE_T = 0.45  // s of scramble after a lid save — vs the full tumble's 1.15
// #3941 slice 147 — HIGH FALLS TAKE THEIR TIME: the full tumble's base, named.
// bail() multiplies it by the lip table at the tick of the crash — the same table
// the sparks pay (slice 145) and the meters bite with (slice 146). The SAVE path
// keeps the flat RIG_SAVE_T: the kit absorbs the slam at any height (slice 20).
export const BAIL_T = 1.15
// SAVE BANKS (#3941 slice 23): pads are protection the run can EARN — every
// chain bank deposits a slam-save fraction per paid pad unit, and a full bank
// buys one more save into the pocket. Full kit (land 6) fills in one bank;
// the cheapest shells need five. Protection, not immortality: the pocket caps
// at SAVE_MAX slams (the lid's free one plus two banked).
export const RIG_BANK = 0.2     // save fraction banked per banked chain, per pad unit
export const SAVE_MAX = 3       // most the pocket can hold — one slam cashes one save

/** Rig a run with the wink units (rungs + a save flag). Junk-safe by law:
 *  any missing, non-finite or negative unit reads 0 — barefoot is the floor.
 *  #8097: a rider sig's `ladderMax` rides through when the rider carries one —
 *  the four flat personas' rigs stay byte-identical (no new key), and the sim's
 *  ladder clamp reads it back through ladderCap (junk-safe to the standard 720). */
export function applyRig(s, rig) {
    const unit = (v) => (Number.isFinite(v) && v > 0 ? v : 0)
    s.rig = { pop: unit(rig?.pop), roll: unit(rig?.roll), save: rig?.save > 0 ? 1 : 0, land: unit(rig?.land) }
    if (Number.isFinite(rig?.ladderMax) && rig.ladderMax > 0) s.rig.ladderMax = rig.ladderMax
    // #8220 (Jon's #8248-C answer): THE LINKER's sig rides through the same way
    // — `manualKeep` only when the rig carries a finite positive one, so the
    // flat personas' rigs stay byte-identical (no new key) and the sim's manual
    // losses read back through manualKeepOf (junk-safe to the standard toll).
    if (Number.isFinite(rig?.manualKeep) && rig.manualKeep > 0) s.rig.manualKeep = rig.manualKeep
    // #8764: THE BUFFER's sig rides through the same way — `biteKeep` only
    // when the rig carries a finite positive one, so the six other personas'
    // rigs stay byte-identical (no new key) and the latch's kept share reads
    // it back through biteKeepOf (junk-safe to the standard toll).
    if (Number.isFinite(rig?.biteKeep) && rig.biteKeep > 0) s.rig.biteKeep = rig.biteKeep
    // #9234: the eighth rider's sig rides through the same way — `chainKeep` only
    // when the rig carries a finite positive one, so the seven other personas'
    // rigs stay byte-identical (no new key) and the ground bail's refused share
    // reads it back through chainKeepOf (junk-safe to the standard death).
    if (Number.isFinite(rig?.chainKeep) && rig.chainKeep > 0) s.rig.chainKeep = rig.chainKeep
    // #9932: the ninth rider's sig rides through the same way — `plantKeep` only
    // when the rig carries a finite positive one, so the eight other personas'
    // rigs stay byte-identical (no new key) and the plant's own toll reads it
    // back through plantKeepOf (junk-safe to the standard toll).
    if (Number.isFinite(rig?.plantKeep) && rig.plantKeep > 0) s.rig.plantKeep = rig.plantKeep
    s.saveLeft = s.rig.save
    s.saveCnt = 0
    s.saveBank = 0
    return s
}

export const TRICK_PTS = {
    Grab: 60, Spin: 40, Flip: 80, Boardslide: 100, '50-50': 90,
    // #8801 (squad slice — THE SLIDE FAMILY): the board slide's reach variants,
    // priced the way slice 41 priced the grabs — the authored name IS the price,
    // by reach difficulty. Boardslide (100) stays the bare default; the deck
    // rotates perpendicular at the bite and the contact end names the trick:
    // Tailslide 110, Noseslide 120, Bluntslide 130 — above the default, below
    // Big Air (150). The genre's own difficulty read on the three poses; the
    // pay ladder mirrors GRAB_PTS's reach ladder one band up.
    Tailslide: 110, Noseslide: 120, Bluntslide: 130,
    Manual: 30, Gap: 500, Manual180: 120,
    Feeble: 70, Crooked: 70, Stall: 40,
    // #8842 — THE TRANSFER: the rail-to-rail link pays as its own word — the
    // combo's continuation, priced at a top rail grind. A deliberate ask (the ↓
    // press at the bite), never an auto-catch; it banks at land()'s own
    // completion margins like every other commit (#3233 read = commit).
    Transfer: 90,
    'Big Air': 150, 'Mega Air': 150,
    Revert: 100,
    // #3941 slice 35: base money; the climb (speed·slope) rides on top at pay time.
    WallPlant: 120,
}

// #8901 — THE COPING'S VERBS PRICE ON THEIR OWN BAND: Smith and Crooked are
// grinds the lip pays, not the lip family's grabs — TRICK_PTS.Crooked (70)
// stays the held-B grab's word and price (#3289's doctrine, untouched), so the
// grind's own pay site reads this overlay FIRST and falls through to TRICK_PTS
// for every other name: 50-50/Boardslide/the slide family pay byte-exact what
// they always did. Both verbs sit above 50-50's 90 on #8801's ladder — Smith
// 135 (both trucks ride the round lip, the deck presented toward the quarter:
// a hold verb, one step above the slide family's ceiling) and Crooked 145 (one
// truck on the lip, the deck angled over the edge: the least stable contact
// the lip pays, below only Big Air's 150). The difficulty argument rides the
// PR body, as the slice asks.
export const GRIND_VERB_PTS = { Smith: 135, Crooked: 145 }
export const grindVerbPts = (name) => (Number.isFinite(GRIND_VERB_PTS[name]) ? GRIND_VERB_PTS[name] : TRICK_PTS[name])

// PRICE THE GRABS (#3941 slice 41 — the classics priced grabs apart): slice 36
// let the rider CHOOSE the grab by direction at the reach, but froze the economy
// flat. This makes the authored name the price, by reach difficulty — the genre's
// own difficulty read on the four poses: Indy is the same-side default, Nosegrab
// reaches the nose with the front hand, Melon reaches ACROSS the body to the
// heel-side rail, and Method — deep back arch, knees to chest — is the showpiece.
// `TRICK_PTS.Grab` (60) survives as Indy's price and as the fallback for any
// future name: the floor never moved. The lip family (Feeble/Crooked, held-B on
// a rail) is a different verb and keeps its own 70 — unchanged here.
// Economy only, physics untouched: score feeds no law (chain mult counts unique
// NAMES, pads bank per clean chain), so every bot line lands at its old ticks.
// Neither bot line ever authors a grab in the AIR — v3 catches no hand — but the
// planner's lines DO name one on their gap/latch air (slice 36's naming at the
// press): v0/v1/v2/v4 ride one Melon, v5 one Nosegrab, so those lines' scores
// shift by the fixed per-name deltas and their pins are re-grounded with reason
// (ticks identical — the proof it is economy, not physics).
export const GRAB_PTS = { Indy: 60, Nosegrab: 90, Melon: 110, Method: 140 }
export const grabPts = (name) => (Number.isFinite(GRAB_PTS[name]) ? GRAB_PTS[name] : TRICK_PTS.Grab)

// REVERT (#3941 slice 2 — the genre's glue): land a trick ON a transition,
// still rolling, and the landing itself pays as its own trick while the chain
// keeps flowing — the bank clock restarts inside the wall, so the line rides
// straight into the next feature. A transition here is the directional slope
// under the board at touchdown: ≥ TRANS_MIN (the plaza at 0 never counts) and
// ≤ TRANS_MAX (the park's side-blend cliffs at 3+ are geometry artefacts, not
// walls a human carves). REVERT_SPEED is the "while rolling" floor — parked
// stalls off a coping pay nothing.
export const REVERT_SPEED = 4.0
export const TRANS_MIN = 0.30
export const TRANS_MAX = 1.60
export function isTransition(slope) {
    return Number.isFinite(slope) && slope >= TRANS_MIN && slope <= TRANS_MAX
}

// BIG AIR (#3941 slice 1 — momentum pays): a launch's amplitude is its apex
// height above its own launch point. A lazy ollie at the cruise floor rises
// ~0.9 m (vy ≈ 4.9) and pays nothing — the tiers need pump-assisted launches:
// an ollie at speed (vy grows with speed) or a fast crest launch where the
// ground drops away. Clean landings only: a bail returns from land() before
// this pays, and a chain forfeit forfeits it with everything else.
// SWITCH stance (#3941 slice 3 — depth without new buttons): land a COMPLETED
// 180 while rolling and the board flips fakie — SWITCH stance: every trick
// commit pays +25% until another rolling 180 landing straightens it. The
// completion margin is the bail law's own 35° (|rot| ≥ |spin| − 35): an
// unfinished spin is already a bail, so "almost switch" cannot exist.
export const SWITCH_SPEED = 3.5     // m/s — the "while rolling" floor at touchdown
export const SWITCH_MIN_ROT = 145   // deg — 180 − the 35° short-spin bail margin
export const SWITCH_BONUS = 1.25
export function landsSwitch(spin, rot, speed) {
    return Math.abs(spin) === 180 && Math.abs(rot) >= SWITCH_MIN_ROT && speed >= SWITCH_SPEED
}

// HOLD-TO-SPIN (#3941 slice 37 — the classics' rotation verb): the park always
// HAD the air time — G = 9.8·1.35 and the 340°/s spin rate mean any air with
// vy ≳ 7 m/s hangs long enough for 360°+ (kicker and plant airs reach 11+) —
// it just never let you ASK: spin committed `steer·180` at takeoff, full stop.
// THPS (1999) drives rotation with a HELD direction: keep holding and the board
// keeps turning, release and the committed target freezes. Extending happens at
// a half-turn boundary (the trick is always a whole multiple of 180°), only
// while steer is CONTINUOUSLY held toward the spin direction — a released or
// reversed steer kills the hold for the rest of the air. Bail law is untouched:
// landing short of the extended target by > 35° (+ pad) bails exactly where the
// old 180-commit bailed short — the risk is the reward's twin, not a new rule.
// Economy rides the single pay() choke, so stance and spell scale it like every
// other trick (read = commit, #3233). n = 1 keeps the old name and price
// byte-identical — 'Spin' at 40; bigger commits earn their own word.
export const spinHalfTurns = (spin) => Math.round(Math.abs(spin) / 180)
export const spinName = (spin) => { const n = spinHalfTurns(spin); return n <= 1 ? 'Spin' : `Spin ${n * 180}` }
export const spinPts = (spin) => TRICK_PTS.Spin * spinHalfTurns(spin)

// MANUAL SPIN LADDER (#3941 slice 38 — the ground twin of slice 37): the manual
// always HAD a rotation — steer captured in the first 0.6 s commits a 180° spin
// at 400°/s — but the spin never STOPPED (a held manual turned 2300°+) and the
// 180 was named by the AUTHOR's claim, not completion (the searched line banks a
// Manual180 it only turned 27°). Now rotation COMPLETES its committed target and
// clamps on the boundary, steer held CONTINUOUSLY toward the spin extends the
// target +180 at each half-turn (Manual180 → 360 → 540 → 720, capped at
// MANUAL_SPIN_MAX 720 — the air ladder's ceiling, its ground twin), released or
// reversed steer freezes it at the completed half-turn, and pay counts COMPLETED
// half-turns. n=1 pays the old Manual180 byte-identical
// (120); n=0 pays the old Manual (30). The single pay() choke keeps stance and
// spell scaling (read = commit, #3233).
export const MANUAL_SPIN_RATE = 180 / 0.45      // deg/s — unchanged commit-time spin rate
export const MANUAL_SPIN_MAX = 720              // deg — the STANDARD ceiling: the air ladder's ceiling is the ground's twin. #8097: a rider sig may raise it (ladderCap below); the standard ladder still ends here at n=4.
export const manualHalfTurns = (rot) => Math.floor((Math.abs(rot) + 1e-6) / 180)
export const manualSpinName = (n) => (n <= 0 ? 'Manual' : `Manual${n * 180}`)
export const manualSpinPts = (n) => TRICK_PTS.Manual + (TRICK_PTS.Manual180 - TRICK_PTS.Manual) * n
// #8097 — THE PIVOT'S LADDER IS ITS OWN CEILING. The standard ladder shuts at
// MANUAL_SPIN_MAX 720; a rider whose sig grows `manualMax` climbs past it while
// the steer is held. ladderCap reads the ceiling off the RIG (applyRig copied
// it from the rider's sig — the ONE door), junk-safe by the same law as every
// read here: a missing, non-finite or sub-standard ceiling reads the standard
// 720, so the four flat personas and every pre-#8097 pack ride the old ladder
// byte-exact. A ceiling, never a wink unit — the economy still rides the one
// pay() choke and manualSpinPts is the SAME linear formula at every n.
export const ladderCap = (rig) => (Number.isFinite(rig?.ladderMax) && rig.ladderMax > MANUAL_SPIN_MAX ? rig.ladderMax : MANUAL_SPIN_MAX)
// RUNG PAYS IN SPEED (#3941 slice 135, #3406): the ladder has always paid in
// points; now it pays in MOMENTUM. When a RUNGED manual (n ≥ 2 half-turns — the
// rung the slice-132 truth table names) COMPLETES, the board kicks out of the two-
// wheel roll faster than it entered: the catch-up throws the deck forward. A rung
// is the flat-ground answer to pumping a transition — hold the ladder, leave fast.
// Law: kick = min(RUNG_FLOW_CAP, BASE + STEP·(n−2)), seed-invariant (n and speed
// only), applied ONLY on the completion path — a bail or a bailed-to-nothing
// manual pays no speed (forfeit law, untouched). Entry keeps its honest tax
// (0.96 at manual:start), and a rung's kick outruns that tax net-positive, so
// holding beats hopping: the anti-stall arc (#3406) spoken in the game's own
// currency. Exported so the harness laws read the SAME numbers the sim kicks by.
export const RUNG_FLOW_BASE = 1.2   // m/s returned to the board at rung (n=2) completion
export const RUNG_FLOW_STEP = 0.5   // extra m/s per rung above n=2 (n=4 pays BASE + 2·STEP)
export const RUNG_FLOW_CAP = 2.2    // m/s — pinned to BASE+2·STEP: MANUAL_SPIN_MAX ends
                                    // the STANDARD ladder at n=4, so the cap IS the top rung's
                                    // word there; a sig ladder's deeper rungs (#8097, n=5/6)
                                    // ride this same cap — the kick law never inflates.

// THE RAIL SINGS ITS SPEED (#3941 slice 137 — the grind's look and sound ride the
// board's velocity). THPS/SSX (this flagship's bar): bombing a rail throws sparks
// hard and clangs bright; a crawl just tickles the coping. Until now a grind looked
// and sounded identical whatever its speed — the spark pool fired at a constant power
// and the latch was one fixed clang. The fix is pure PRESENTATION: the board's speed
// is COMMITTED physics that the grind never touches (grinding adds no m/s — the only
// exit kick in the game is the manual rung, slice 135), so the cabinet can safely read
// it. At the latch the sim reports that truth on ONE additive byte — `railflow:<m/s>`,
// the board's real speed the instant the rail bites — and the sparks + gravel voice
// scale off `railJuice`. Honest by construction: railflow grants nothing; it is a
// gauge, not a gift (the forfeit/spend law of the rung has no twin here — a rail pays
// points on the trick table, never speed). RAIL_FAST is the speed the juice saturates
// at, below MAXV so the whole playable span varies. Exported so the harness reads the
// SAME mapping the cabinet paints by.
export const RAIL_FAST = 9.0
export const railJuice = (speed) => Math.max(0, Math.min(1, speed / RAIL_FAST))

// #3941 RAIL LINE (Jon's steer, #6841 answer: "make rails the heart — lines
// that link rails together, reasons to seek the next one"). STEEL TO STEEL:
// pop off one rail and latch a DIFFERENT rail within the window — rail→air→
// rail, no concrete touch (land() and bail() break the link) — and the link
// pays as its own unique through the ONE addTrick/pay economy (stance ×1.25,
// spell ×2, chain mult, charge deposit all ride it like any commit). Same
// rail re-latched pays nothing — the line is the LINK, not the loop. The
// window measures from the rail's own exit stamp; the grind cooldown already
// paces the shortest pop (~0.4 s), so 1.5 s is reach, not slack.
export const RAIL_LINE_PTS = 250
export const RAIL_LINE_WINDOW = 1.5
// #8842 — THE TRANSFER WINDOW: how close the next steel must sit (horizontal
// metres, railClosest) for a live grind's ↓ press to re-latch onto it. The
// park's authored chains (ledge→link→rim, roof2→bank-spur→bowl-rim, the deck
// trio) each start 0.4–2.5 m past the rail they leave, so 2.5 covers every
// link and still excludes the diagonal neighbours (≥3.9 m). Reach, not slack:
// the transfer is a deliberate ask and a miss bails (#3233 read = commit).
export const TRANSFER_REACH = 2.5
// #10530 (squad slice — lane mini) — THE END READS BEFORE IT ARRIVES: bill
// item 3's read-ahead window — metres of steel left to the APPROACHED end at
// which the end names what lies beyond it ("the exits read BEFORE the rail
// ends"). ~2.3 s at the grind's slowest speed (vt floors at 1.6), ~1 s at a
// healthy 5 m/s: the rider reads the choice while there is still steel under
// the board to act on it. The window is a read, never a law — the exits
// themselves (manual out, ollie, transfer, end pop) are untouched.
export const EXIT_READ_AHEAD = 5.0
// the probe just past the tip that names the ground beyond the end — far
// enough to clear the tip's own footprint, short enough to still read "the
// next feature", the same share findTransfer's window covers
const EXIT_READ_PROBE = 1.2
// the read's own voice, per kind — the callout names what the end offers, in
// the bill's words: the rail onward, the gap, the drop to the flat
const EXIT_READ_SAY = { rail: 'END AHEAD — RAIL ON', gap: 'END AHEAD — THE GAP', drop: 'END AHEAD — THE DROP' }
// #10530 (squad slice — lane mini) item 4 — THE LINE IS A LINE: how many
// steel links BEYOND the first the chain law draws. The tip marker headlines
// one link (exitAimOf); the chain markers whisper the rest — two hops is a
// line you can read ("this rail leads to that one, which leads to the
// next"), three reads as a billboard. The cap is the art's, not the law's:
// the walk stops where the line honestly stops, the cap only trims the tail.
export const LINE_AHEAD_MAX = 2
// #8220 — THE MANUAL CARRIES THE LINE (Jon's #8248-C answer: "give the sixth
// skater a different ability, one that visibly works in the park as it is
// today (for example carrying speed through a manual)"). The railWindow reach
// this slot first carried is CLOSED — the park has no steel-to-steel geometry
// to span (measured, #8284's death) — and the sig is re-cut to the manual's own
// losses: `manualKeep` is the share of them that SURVIVES while the rider is
// committed (finite, > 0 and < 1 → that factor; the standard, a HIGHER sig
// (1.0 → 1: the refusal never overshoots), junk (NaN, a string, missing key,
// null, undefined) all → 1 = the standard toll and drag whole). Same junk-safe
// ceiling shape as ladderCap (#8097): a rig that never heard of the key loses
// speed exactly as it always did, which is what makes old packs and the five
// other personas resume byte-identically. The factor is a REFUSAL, never a
// gift — it shrinks losses the manual already imposes; nothing here adds
// speed, and the rung kick stays the game's only exit kick.
export const MANUAL_TAX = 0.96      // the manual's honest entry toll — every rider pays it; the Linker's manual refuses 65% of it
export const manualKeepOf = (rig) => (Number.isFinite(rig?.manualKeep) && rig.manualKeep > 0 && rig.manualKeep < 1 ? rig.manualKeep : 1)

// #8764 — THE BUFFER's junk-safe refusal factor, read at the latch's ONE site:
// a finite factor in (0, 1) refuses that share of the bite's OWN loss (the
// kept share the slice-140/141/142 curve priced); everything else — the
// standard 1, a HIGHER sig (the refusal never overshoots), NaN, strings,
// missing keys, null, undefined — reads 1 and the steel charges whole,
// byte-exact, exactly as it always did. Refusal only, never a gift: the
// refused loss shrinks the share toward 1 but never reaches it.
export const biteKeepOf = (rig) => (Number.isFinite(rig?.biteKeep) && rig.biteKeep > 0 && rig.biteKeep < 1 ? rig.biteKeep : 1)

// #9234 — the eighth rider's junk-safe refusal factor, read at the ground bail's ONE
// site: a finite factor in (0, 1) refuses that share of the chain's OWN death
// (the sparks pay (1 − factor); the line's record — its names, its multiplier —
// stands); everything else — the standard 1 (the chain dies whole, byte-exact,
// exactly as it always did), a HIGHER sig (the refusal never overshoots), NaN,
// strings, missing keys, null, undefined, 0, negative — reads 1. Refusal only,
// never a gift: the refused death shrinks the toll toward 0 but the factor
// never reaches it, the ground's cut reads the LIVING chain untouched (slice
// 148's formula never moves), and the save path stays the helmet's law — a
// persona never touches it, so the kit still eats the slam whole, chain and all.
export const chainKeepOf = (rig) => (Number.isFinite(rig?.chainKeep) && rig.chainKeep > 0 && rig.chainKeep < 1 ? rig.chainKeep : 1)

// #9932 — the ninth rider's junk-safe refusal factor, read at the plant
// family's TWO toll sites (the wall plant's PLANT_KEEP and the roof-crest's
// CREST_KEEP — the code's own one trick): a finite factor in (0, 1) refuses
// that share of the plant's OWN drive bill (the kept share is
// 1 − (1 − KEEP) × factor, so exit speed never exceeds entry); everything
// else — the standard 1 (the toll whole, byte-exact, exactly as it always
// did), a HIGHER sig (the refusal never overshoots), NaN, strings, missing
// keys, null, undefined, 0, negative — reads 1. Refusal only, never a gift:
// the climb→pop conversion (PLANT_GAIN) is untouched — the height stays
// bought — and the stance grants no wink units, so a bare rig rides zero
// under the Planter too.
export const plantKeepOf = (rig) => (Number.isFinite(rig?.plantKeep) && rig.plantKeep > 0 && rig.plantKeep < 1 ? rig.plantKeep : 1)
// #3941 TRIPLE LINE (Jon's #6841 DEPTH: "reasons to seek the next one") — the
// line ESCALATES: the second steel pays RAIL_LINE as before; every steel after
// it (a third, a fourth — the line keeps growing, ledge→link→ledge is a real
// chain) pays TRIPLE_LINE, double the base, through the same ONE addTrick
// economy. The count rides `railLineN`, an additive state byte: it advances on
// each PAID link and any latch without a live link restarts it at 0 — a stale
// window never mis-prices a fresh line, and land()/bail() kill the count with
// the stamp. Presentation stays read = commit: the banner names the tier.
export const TRIPLE_LINE_PTS = 500

// #3941 slice 140 — STOMP THE LATCH: THE RAIL TAKES ITS TOLL, AND THE BOARD CAN
// REFUSE MOST OF IT. Slice 137 gauged the rail's speed but never said the rail
// CHARGES for it: since rails first paid, the latch has skimmed 8% of along-speed
// (the inline 0.92 on `vt`) — genre-true blade friction, landing metal-first. It
// was the one toll in the plaza economy with no answer: pump, push and revert are
// verbs, the crouch (slice 139) refuses the flats' drag, but the bite just paid.
// Hold **↓** as the rail catches the deck and the legs absorb the drop: the share
// kept rises from RAIL_TOLL to STOMP_KEEP. Refused, not waived — STOMP_KEEP < 1,
// the trucks are still on the rail — and there is no `s.speed +=` anywhere in the
// verb: exit speed can never exceed entry speed, honest by construction like its
// plaza cousins, and the manual rung (slice 135) stays the game's only exit kick.
// The absorb occupies the body, so two existing payouts fork on it: the latch grab
// (slice 25) is FORFEITED while stomping — a body compressing onto the rail is not
// also presenting a hand on the deck's lip — and the nollie stamp (slice 120,
// ↓ held at the commit) claims the same legs first: hold ↓ from the ground and the
// takeoff buys the nose's naming bonus with NO stomp, tap ↓ late (after the commit)
// and the landing absorbs with NO nollie. One leg, one job — slice 139's push fork
// at the rail. And a manual carries into the air (its legs are balancing): ↓ does
// not stomp mid-manual either. Exported so the harness pins both sides of the
// toll by the SAME literals the sim spends.
export const RAIL_TOLL = 0.94    // the rail's share of along-speed at the bite — the named 6% toll (#7800: 0.92 -> 0.94 — "rails keep it"; the steel order stays strict: STEEL_DECK 0.88 < 0.94 < STEEL_COPING 0.95 < STOMP_KEEP 0.97 < 1)
export const STOMP_KEEP = 0.97   // legs that absorb keep this share; < 1 — refused, never waived

// #3941 slice 141 — THE COMPRESS WINDOW: FRESH LEGS REFUSE MORE THAN STALE ONES.
// Slice 140 named the refusal but priced it FLAT: ↓ held at the bite bought the
// same 0.97 whether the rider tapped it that tick or had squatted on it since the
// ground. Real absorb is a TIMING verb — you bend the knees as the metal arrives
// and extend THROUGH the catch; legs already folded when you left the ground spent
// their travel on the pop and have nothing left for the rail. So the stomp pays on
// a curve: `s.cAge` (the additive compress clock every step counts while ↓ is
// held, reset on release) is the held duration AT the bite; held no longer than
// COMPRESS_HOLD the refusal is FULL (slice 140's 0.97 stands exactly — a press at
// the tick, and every press inside the window, is a fresh absorb), it fades
// linearly across COMPRESS_FADE, and a stale hold pays the bare RAIL_TOLL — the
// fork semantics untouched (the leg still forfeits the grab and still declines
// manual/nollie: legs committed but late is still legs committed). Honest by
// construction like the slice before it: the curve never leaves [RAIL_TOLL,
// STOMP_KEEP], both < 1, no `s.speed +=` — a stale hold refunds NOTHING a bare
// latch didn't also refuse (credit 0 ≡ bare vt), so the wire byte `sq` is exactly
// the extra share refused above the toll, in hundredths. Exported so the harness
// pins the whole curve by the SAME literals the sim spends.
export const COMPRESS_HOLD = 0.30  // s — ↓ held ≤ this at the bite = fresh legs: full STOMP_KEEP
export const COMPRESS_FADE = 0.20  // s — past HOLD the refusal fades linearly; by HOLD+FADE the toll is whole
// Freshness credit 0..1 by held-age at the bite: 1 inside the window, 0 past it.
export const compressFresh = (age) => Math.max(0, Math.min(1, 1 - (age - COMPRESS_HOLD) / COMPRESS_FADE))

// #3941 slice 142 — THE RAIL SELLS ITS OWN STEEL: THE PLAZA IS NOT ONE SURFACE.
// Since rails first paid (the slice-3 era inline 0.92) EVERY latch has skimmed the
// same 8% — as if the whole plaza were one piece of steel. It isn't, and anyone who
// has dropped in knows the difference: the polished pipe on a ramp lip (coping) is
// waxed, fast, and spits sparks; a concrete ledge lip grabs the trucks and drags;
// the plaza's own handrails sit in between. So the kept share at the bite is priced
// by the STEEL, not by a flat toll: base = steelToll(rail) — STEEL_COPING on the
// polished lips (a 5% bite), STEEL_DECK on concrete (a 12% bite), and the shipped
// RAIL_TOLL byte-exact on standard rails, which keeps every pin cut before this
// slice standing. The stomp still answers, and it answers the SAME way everywhere:
// compressFresh (slice 141) refunds across the compress window to the shared ceiling
// STOMP_KEEP (slice 140) — the absorb lives in the legs, not in the steel — so a
// perfectly timed ↓ keeps 0.97 whether it lands on chrome or concrete. What the
// steel moves is the STARTING line and therefore the size of the refund: rough
// concrete repays good timing the most (+0.09), polished coping the least (+0.02),
// because a rail that cheats you less has less to give back. Honest by construction,
// the same arithmetic as the two slices before it: STEEL_DECK < RAIL_TOLL <
// STEEL_COPING < STOMP_KEEP < 1, the kept share spans [base, STOMP_KEEP] for the
// rail you actually bit, and there is no `s.speed +=` anywhere — exit ≤ entry on
// every steel, and the rail still charges on all three. Exported, with STEEL_RING
// (the Hz the bare clang shifts per steel — coping rings higher, concrete thuds
// lower) and steelOf/steelToll, so the harness pins the whole grid by the SAME
// literals the sim and the cabinet spend.
export const STEEL_COPING = 0.95   // polished ramp lip — the 5% bite, the plaza's fastest steel
export const STEEL_DECK = 0.88     // concrete ledge lip — the 12% bite, the plaza's roughest steel
export const STEEL_RING = { coping: 260, rail: 0, deck: -280 }   // Hz the bare latch clang shifts by steel
// Which steel a rail is made of: kind names the polished lips, `deck: true` flags
// the concrete ones; every other rail is the plaza's standard pipe.
export const steelOf = (r) => (r && r.kind === 'coping') ? 'coping' : (r && r.deck === true) ? 'deck' : 'rail'
export const steelToll = (r) => steelOf(r) === 'coping' ? STEEL_COPING : steelOf(r) === 'deck' ? STEEL_DECK : RAIL_TOLL

// #3941 slice 217 (#7901) — THE STEEL SPEAKS ON ALL FOUR AXES: slice 142 priced
// the BITE (steelToll) and the RING (STEEL_RING); two feel axes were still
// one-size everywhere — the balance fight and the hop. Anyone who has dropped
// onto a stone lip knows the difference: waxed pipe runs steady and throws
// you; concrete bites the trucks, fights the meter and eats the pop. So the
// kept share is no longer the steel's only word. STEEL_WOBBLE multiplies the
// seeded drift at the bite (the meter's own seed — grab damp and lipPay ride
// on top in the order slice 146 set); STEEL_POP multiplies the OLLIE-OUT —
// the hop the rider CHOOSES, the verb that links grind→hop→grind — while the
// end pop (the rail simply ending) is untouched: not a chosen hop. The order
// mirrors the toll's: fast steel = smooth + lively, rough steel = biting +
// dead, and `rail` is NEUTRAL on both tables — every pin cut before this
// slice stands byte-exact on standard steel, the slice-142 law. Stall is a
// separate verb (coping-only, #3289) and is not re-touched. No `s.speed +=`
// anywhere and no toll moved: the pop table scales a vy the air already owns
// and the wobble table scales a seed the meter already seeds — both grants
// nothing, honest by construction like the tolls before them. Exported with
// steelWobble/steelPop so the harness pins the grid by the SAME literals the
// sim spends.
export const STEEL_WOBBLE = { coping: 0.8, rail: 1, deck: 1.25 }  // the meter's bite: waxed runs steady, stone fights
export const STEEL_POP = { coping: 1.12, rail: 1, deck: 0.85 }    // the hop's throw: the lip pops you, concrete eats it
export const steelWobble = (r) => STEEL_WOBBLE[steelOf(r)]
export const steelPop = (r) => STEEL_POP[steelOf(r)]

// #3941 slice 145 — HIGH LIPS PAY FOR THE DROP: THE SPARK METER READS THE GROUND.
// Since trickle was cut (the slice-2 era) every spark paid the same six whether the
// rider balanced a 0.72 m plaza rail or the deckedge 3.9 m above the plaza floor —
// the roof and its baby brother the coping lip charged, rang and PAYED alike, one
// constant for heights 5× apart. A bail off the deckedge is not a bail off the
// plaza: the drop is the danger, and the danger is the part worth paying for. So
// every spark (grind AND stall) multiplies its base by lipPay — the board's own
// height at the tick the spark flies, read where the rider IS, not bolted onto the
// rail table: the drop-in pays its top and not its foot, and a rail that ends at
// ground level ends its premium with it. The floor keeps the plaza honest — lips a
// rolling ollie mounts (stair, plaza, pipe coping, the spot's ledge by a hair) stay
// at base; the premium starts where the danger starts. Monotone, capped at double:
// the drop sweetens the spark, it never snowballs. Exported so the harness pins the
// exact ladder the sim spends: plaza 1.000, ledge 1.217, roof 1.673, deckedge 1.907.
export const LIP_PAY_FLOOR = 1.2   // m — up here, it's plaza traffic; a hop mounts these lips
export const LIP_PAY_K = 3.0       // m of drop above the floor per +100% spark pay
export const LIP_PAY_MAX = 1.0     // the premium caps at 2.0× — risk-priced, never snowballed
export const lipPay = (y) => 1 + Math.min(LIP_PAY_MAX, Math.max(0, (y - LIP_PAY_FLOOR) / LIP_PAY_K))
// #3941 slice 146 — HIGH LIPS BITE BACK: THE METER READS THE GROUND TOO.
// Slice 145 priced the drop into the sparks and its own gaps named the rest:
// the premium taxed a danger that was still only visual — drift was seeded
// ±0.25 everywhere, so the deckedge 3.9 m over concrete balanced exactly like
// plaza steel. THPS (PS1, 1999) has no such flat rails: the high ones demand
// correction. So the SAME exported table now pays at TWO more sites: the grind
// and stall balance drift multiply by lipPay(y) — the board's own height at
// the tick the drift pushes, the same tick and variable the spark pays from.
// What pays 1.9× bites 1.9×: washout time shrinks 1/lipPay with height, capped
// at double-harsh by LIP_PAY_MAX (the premium never snowballs, the danger
// never does either). Under the floor lipPay = 1.0 — plaza steel, coping and
// every pinned line byte-exact. Steer authority (1.5 grind / 1.6 stall) is
// untouched: drift×1.9 tops out at 0.475/s, still dominated — a high lip is a
// dare, not a death sentence. The grab's 0.55 damp rides the scaled drift
// (both multiplicative — hands steady even a roof). No new state, no new wire:
// grindBal/stallBal/grindRisk already carry the read. RUN_V stays 12.
// #3941 slice 147 — HIGH FALLS TAKE THEIR TIME: THE CLOCK PAYS THE DROP TOO.
// Slice 146 bit the meter and its own gap named the rest: the FALL was still one
// size — a deckedge wash tumbled for the same BAIL_T as a plaza trip. THPS (PS1,
// 1999) is a timed game, and from up high the ground takes you longer. So the
// SAME exported table now pays at a fifth site: bail() reads the table at the
// tick of the crash and multiplies the tumble clock by it — what pays 1.9× rides
// the ground 1.9× longer, capped at double by the same LIP_PAY_MAX. The run
// clock drains during tumble, so the premium fall costs daredevil TIME, closing
// the loop money (145) → meter (146) → fall (147). Under the floor the tumble is
// the old 1.15 s byte-exact; the rig SAVE stays flat RIG_SAVE_T — the kit
// absorbs the slam at any height (slice 20 doctrine). s.y is frozen through the
// tumble (the branch returns before ground physics), so one read prices the
// crash and the byte. One additive counter — fallRk, the percent on the state
// where the wire speaks it (old packs read undefined → 0); RUN_V stays 12.
// #3941 slice 148 — GROUND TAKES ITS CUT: THE WIPE GETS PRICED TOO.
// Slices 145-147 priced the spark, the meter and the clock, and 147's own gap
// named the last one-size cost: chain loss stayed binary — a bail wiped the
// line whole whether it died at plaza or 3.9 m over concrete. The rules are
// the rules (THPS PS1 1999 kills the whole combo on any bail — the chain
// still dies, anywhere, byte-exact). What the park prices is not WHETHER the
// line dies but WHAT the fall costs beyond it: at the crash tick, BEFORE the
// wipe, the dead line's bank-worth round(chainPts × mult) is billed by the
// SAME table at rk − 1 — cut = min(score, round(chainPts·mult·(rk−1))),
// spent off the banked score. Plaza (rk 1.0) pays exactly nothing: every
// pre-slice pin, ghost and witness stands byte-exact. The roof bills 67% of
// the killed line's worth, the deckedge 91%, the cap (rk 2.0) a full second
// line — what pays 1.9× for its sparks costs 1.9× coming off the same lip.
// The clamp is honest money: the ground can never take more than the till
// holds (pack law: score ≥ 0), and a line worth nothing (chain empty) pays
// nothing. The rig SAVE pays no cut — the kit absorbs the slam AND its bill
// (slice-20 doctrine, extended to money). Additive counters fallCut and the
// cut flash; old packs read undefined → 0; RUN_V stays 12.
// #3941 slice 149 — THE STEEL TELLS YOU FIRST: THE WARNING GETS A NUMBER.
// 145-148 priced the danger AFTER the wash — spark, meter, clock, bank. The
// gap they left: nothing spoke BEFORE the crash that THIS steel is expensive.
// The park already knows both halves on every rail tick — how close the board
// is to washing (the balance meter, grind |bal| > 1, stall |bal| > STALL_BAIL)
// and how expensive the lip is (lipPay) — so the tell is their product, in the
// same money: at both balance sites, EVERY tick while the line is alive,
// tell = round(min(1, |bal|/thresh) × round((lipPay − 1)·100)) — how
// close × how expensive, 0..100. Plaza (rk 1.0) tells nothing at any tilt;
// at the deckedge a hair from washing says 91. The tell lives exactly while a
// line stands on steel: zeroed at the attach, both clean detaches, the kit
// save and the tumble recovery — a save eats the warning as it ate the bill,
// and an air bail never had a rail meter to speak. bail() commits the last
// live number as byte tell:<n> after fall:/cut: (read = commit; the wire
// riskTell speaks it ALIVE-only — the warning and the bill never speak at
// once). Additive counter; old packs read undefined → 0; RUN_V stays 12.
export const TELL_WARN = 40   // the percent of the lip's full dare at which the tell goes loud (spark flare + one groan per ride)

// #3941 slice 150 — THE DARE PAYS: the mirror of slice 148's bill. The ground
// takes (rk − 1)× the dead line when a hot ride washes; the bank PAYS when the
// same hot ride comes home on two feet. A ride carries the hottest meter it
// stood on (darePeak, fed by both steel meters); a CLEAN landing cashes
// round(peak × DARE_GAIN) — a byte dare:n, a wire dare that speaks the pending
// cash from the rail through the air until the landing settles it. Below
// TELL_WARN nothing is armed (plaza pays nothing, byte-exact); bail() zeroes
// the peak at the crash AND at the kit save, so a slam can never cash the dare
// it failed to survive. The dare starts where the metal speaks: gain × the same
// line the groan crosses. Additive; old packs read undefined → 0; RUN_V stays 12.
export const DARE_GAIN = 4   // what a survived dare multiplies its hottest meter by, at the landing

// #3941 slice 151 — THE DARE SIMMERS: slice 150 priced the RIDE (the hottest
// meter × DARE_GAIN); this prices the DWELL. Every tick the tell stands at or
// above TELL_WARN feeds one accumulator (dareSizzle, both steel meters); the
// first SIZZLE_FREE seconds are free — the kiss pays no premium — then the
// simmer earns DWELL_GAIN per second of hot steel, capped at SIZZLE_MAX so a
// marathon seat pays a bonus (+100), not a runaway. The simmer rides the SAME
// wire dare (read = commit: what the wire speaks through the air is what the
// landing pays), and it burns at the slam AND the kit save like the peak — a
// stale simmer can never leak into the next dare. Additive; old packs read
// undefined → 0; RUN_V stays 12.
export const DWELL_GAIN = 40   // what one second of hot dwell adds to the dare, at the landing
export const SIZZLE_FREE = 0.5 // the first half-second of danger is free — the kiss pays no premium
export const SIZZLE_MAX = 2.5  // the simmer caps at +100: a bonus for the long seat, never a runaway
function simmerPts(s) { return Math.max(0, Math.min(s.dareSizzle || 0, SIZZLE_FREE + SIZZLE_MAX) - SIZZLE_FREE) * DWELL_GAIN }

// #3941 slice 218 (#8973) — THE BALANCE-OUT BONUS: the clean-ride twin of the
// dare simmer. Slice 151 priced the DWELL on LOUD steel — every tick the tell
// stands ≥ TELL_WARN feeds dareSizzle and the landing cashes it with the peak.
// This prices the HOLD on the QUIET band: every tick the tell stands alive but
// quiet (0 < tell < TELL_WARN — the meter speaks, the line is held, the rider
// balanced the fight against the seeded drift) feeds one accumulator (balOut,
// both steel meters — one purse, the same discipline). The first BALANCE_FREE
// seconds are free — the simmer's own window, the kiss pays no premium — then
// BALANCE_GAIN a second, capped at its own SIZZLE_MAX twin so a marathon held
// line pays a bonus (+50, half the simmer's +100), never a runaway. It pays at
// the CLEAN-DETACH family — the stall pop, the grind ollie, the rail's end pop
// (the line lived, the rider balanced, the exit was clean): its own purse,
// banked the tick the steel ends; the dare at the landing is a different
// virtue and stays byte-untouched. It burns at every zero site beside the
// simmer — a stale bonus can never re-spend itself at a later crash — and a
// washed line pays nothing, byte-exact. Plaza never arms: the tell never
// speaks where the premium is 0, mirroring slice 150. The transfer carries it
// (rail→rail with NO air is the same ride — the dare carries there too).
// Additive; old packs read undefined → 0; RUN_V stays 12.
export const BALANCE_GAIN = 20   // what one second of held quiet balance adds at the clean detach
export const BALANCE_FREE = 0.5  // the first half-second of the hold is free — the simmer's own window
export const BALANCE_MAX = 2.5   // the hold caps at its SIZZLE_MAX twin: +50, a bonus, never a runaway
function balOutPts(s) { return Math.round(Math.max(0, Math.min(s.balOut || 0, BALANCE_FREE + BALANCE_MAX) - BALANCE_FREE) * BALANCE_GAIN) }
function payBalanceOut(s) {   // the bonus's pay door — the three clean detaches ring it (one purse, one voice)
    const n = balOutPts(s)
    s.balOut = 0
    if (n > 0) { s.score += n; say(s, `BALANCE-OUT +${n}`); ev(s, `balout:${n}`) }
}

// #3941 slice 155 — THE PURSE BUYS SPEED: slices 150–153 made survived danger
// money, but the money only ever landed in the till — #3406's "more inherent
// momentum" note got push, carry, the carve brake, the plant payback, the rung
// kick and the crouch, yet the park's RISKIEST verb still paid in points only.
// SSX's doctrine (the flagship bar): style pays ADVANTAGE — the hotter the
// line, the more the course gives back. So the byte the till takes buys the
// roll: at the clean-landing pay site the dare pays speed too, on slice 135's
// ladder family (BASE is the rung's own entry word, so #5233's answer reads on
// both verbs). The kick is a PURE FUNCTION of the paid byte (read = commit),
// double-clamped at MAXV like the rung's, and its voice rides the APPLIED
// delta (slice 136's rungflow doctrine): a run at the ceiling pays no byte, so
// the cabinet can never voice a speed the board never got. Clean-side only by
// construction — the pay site sits downstream of both burn paths (bail returns
// above; the crash and the kit save zero the peak), so a dare that was not
// survived buys not one metre per second. Additive; old packs read undefined
// → the kick simply never fires pre-slice; RUN_V stays 12 (hashState hashes
// stateOf, not the event queue).
export const DARE_KICK_BASE = 1.2   // the rung ladder's entry word — the kick family's floor
export const DARE_KICK_RATE = 0.003 // m/s bought per point of the byte paid (288 → 2.06, 428 → 2.48)
export const DARE_KICK_CAP = 2.5    // the family's safety word — binds above 433 pts, never inside the measured band

// #3941 slice 153 — THE SIMMER NAMES ITS KITCHEN: the purse is one (dareSizzle
// cooks both meters — slice 151's law), but the cash flash can attribute it:
// the dominant loud-dwell meter. '' when NEITHER fed (nothing to name); a
// kitchen that never lit can't be a tie, so the fed one wins outright (the
// 0.001 floor — one tick of feed is 1/60, far above it); BOTH when the two
// kitchens cooked within a hair of each other (the max(0.15, 25%) deadband —
// a tie reads as a tie, not a coin flip), else the hotter one. Presentation-
// channel additive: the wire's dareSrc speaks it live, the flash stamps it at
// the cash; the MONEY never reads it (the price is peak × 4 + the one simmer —
// attribution is the read = commit's voice, not a second economy). Additive:
// old packs read undefined → ''.
function dareSrcOf(s) {
    const rw = s.dareRailDwell || 0
    const sw = s.dareStallDwell || 0
    if (rw <= 0.001 && sw <= 0.001) return ''
    if (rw <= 0.001) return 'STALL'   // the rail's kitchen never lit — the freeze dominated outright
    if (sw <= 0.001) return 'RAIL'    // the stall's kitchen never lit — the ride dominated outright
    if (Math.abs(rw - sw) <= Math.max(0.15, 0.25 * (rw + sw))) return 'BOTH'
    return rw > sw ? 'RAIL' : 'STALL'
}

// TWICE THE FLIP (#3941 slice 43 — completing what slice 38 did on the ground):
// the classics COMPLETE a flip — one whole turn and the board stops flat at the
// catch — and price doubles as their own trick. Until this slice `flipRot` ran at
// 1020°/s until the rider touched down, so a long air visibly over-rotated a
// second turn while the economy paid one `Flip`, and landing mid-second-rotation
// paid it anyway. FLIP_DEG is one turn; the bail/pay margin keeps slice 1's
// honest 60° slack (the shipped single-flip line 300 = 360 − 60) and rides the
// turns, so a double asks for 660 − pad. FLIP_MAX_TURNS caps the ask at two —
// three turns at 1020°/s is a bigger number, not a bigger verb (slice 38's
// ceiling doctrine, at 360° granularity). `flipPts(1)` is byte-identical to the
// old flat 80, and `flipName(1)` the old 'Flip'.
export const FLIP_DEG = 360
export const FLIP_SLACK = 60
export const FLIP_MAX_TURNS = 2
// THE FLICK GETS ITS NAME (#3941 slice 119 — the last trick family is named):
// THPS (PS1, 1999) never lands a generic FLIP — the board spinning one way is
// a Kickflip, the other a Heelflip, and the game prints it. The sim already
// carries the sign (at.flipDir set at the commit edge, speed > 5 flicks the
// fast-board way; slice 118's bail-flight mirror reads the same stamp) and the
// already mirrors flipRot across it — only the NAME was generic. dir > 0 is
// named Kickflip, dir < 0 Heelflip, n ≥ 2 doubles the word. A dir that is not
// finite (pose rigs, old test fakes — slice 118's guard shape) pays the legacy
// name byte-exactly. NAMING, NOT PRICING: both names keep flipPts (80 × n),
// because direction here is a byproduct of board speed at the commit, not a
// reach CHOICE like slice 41's grabs — pricing by name would tax momentum, and
// momentum pays (slice 1).
// THE NOSE TAKES THE LOAD (#3941 slice 120): THPS (PS1, 1999) lets you ASK
// for the off-nose pop — hold the modifier and the flick becomes a NOLLIE,
// and the game prints the whole word: "Nollie Kickflip". Unlike slice 119's
// direction (a byproduct of board speed at the commit — naming, not pricing),
// the held crouch at the commit edge IS a choice, so it prices like slice 41's
// authored grabs: NOLLIE_PTS rides on top of the flick's own price. The word
// order follows the street idiom — the stance rides in front: Nollie Double
// Kickflip. A non-finite dir (pose rigs, old fakes — slice 118/119's guard)
// ignores the modifier and pays the legacy bytes exactly.
export const NOLLIE_PTS = 20
// THE STANCE GETS ITS WORD (#3941 slice 121): THPS (PS1, 1999) never exits
// fakie silently — the completed 180 that straightens the board is a HALFCAB
// (half of a caballerial: one turn, by definition), and the word composes in
// front like every other stance word (slice 120's street order): Halfcab
// Kickflip, Halfcab Nollie Double Heelflip. The CALLER computes `cab` from the
// stance commitment itself (s.sw && landsSwitch at land()'s own landing speed),
// so the name can only fire where the stance actually straightens — read =
// commit. NAMING, NOT PRICING (slice 119 doctrine): the stance is a byproduct
// the player earned one trick earlier and it already pays +25% on every switch
// commit (SWITCH_BONUS) — the exit word rides the same price, byte-exact.
// Legacy bytes hold: a non-finite dir (pose rigs, old fakes — the slice
// 118/119/120 guard shape) ignores cab just as it ignores nollie, and a
// spin beyond one turn keeps its ladder word (a cab is HALF a caballerial).
export const CAB_SPIN = 'Halfcab'
export const landSpinName = (spin, cab) => (cab && spinHalfTurns(spin) === 1 ? CAB_SPIN : spinName(spin))
export const flipName = (n, dir, nol, cab) => {
    const flick = Number.isFinite(dir) && dir !== 0 ? (dir > 0 ? 'Kickflip' : 'Heelflip') : null
    if (flick === null) return n >= 2 ? 'Double Flip' : 'Flip'
    return (cab ? 'Halfcab ' : '') + (nol ? 'Nollie ' : '') + (n >= 2 ? 'Double ' : '') + flick
}
export const flipPts = (n, nol) => TRICK_PTS.Flip * n + (nol ? NOLLIE_PTS : 0)

// SPECIAL meter (#3941 slice 4 — the flagship payday, THPS4's special): every
// clean trick commit deposits charge (a Revert, the flow verb, deposits 2) and
// the meter caps at SPECIAL_MAX. A full meter WAITS on the board — the next
// liftoff spends it and opens SPECIAL_T seconds of ×2 on every trick commit.
// Auto-fire at the start of the next air is #3963's recorded default; Jon's
// word, whenever it lands, wins. The clock never refunds: bails cost the line,
// not the spell.
export const SPECIAL_MAX = 6      // paid commits that fill the meter (Reverts count double)
export const SPECIAL_T = 3.0      // seconds of ×2 once the spell fires
export const SPECIAL_MULT = 2

// CHALLENGE ROUTING (#3941 slice 5 — the park tour): a per-run chain of three
// objectives that walks the line through the whole plaza and cashes the verbs
// the slices built. Sequential — only the ACTIVE objective completes — and
// every payout is raw score (outside pay(): pickups stay outside the economy,
// slice 3's law). Progress survives bails like the stance does; the run is
// the unit. Completing all three pays CHALLENGE_BONUS once.
// #3941 slice 7: the tour table lives in levels.js as the STAGE ladder.
// Stage 0's objs ARE slice 5's tour — same names, same shorts, same money —
// so every slice-5 law and both autopilot pins read the identical numbers.
export const CHALLENGES = STAGES[0].objs
export const CHALLENGE_BONUS = STAGE_BONUS

export const BIG_RISE = 1.30   // m above launch → BIG AIR
export const MEGA_RISE = 1.90  // m above launch → MEGA AIR
export const BIG_PER_M = 220   // pts per metre past the threshold
export function bigAir(rise) {
    if (!Number.isFinite(rise) || rise < BIG_RISE) return null
    const tier = rise >= MEGA_RISE ? 'Mega Air' : 'Big Air'
    return { tier, pts: TRICK_PTS[tier] + Math.round(BIG_PER_M * (rise - BIG_RISE)) }
}

// #12654 — THE WORD NEEDS THE BOARD OVER SOMETHING. The pay is the terrain's
// (slice 1's momentum economy, settled by Jon's C answer on #12656: the flat
// pumped ollie KEEPS its points — every pinned row holds); the WORD is the
// board's: an amplitude shouts only where the air was over something other
// than the same flat ground. Three contexts hold it — the hole crossed as
// today (#10960's proved gap), a wall plant (the amplitude PERFORMED, bought
// with the climb — the same performed-context precedent), or the ground under
// the board changing level by at least AIR_WORD_DROP in EITHER direction (a
// drop it fell into, or a landing on a deck/band/rim above the launch — the
// viaduct's band-top plant pops measured +1.6, the bowl pop −0.99). The
// plaza's micro-relief rides ≤0.18–0.25 and the flat ollie lie measured
// 0.14, so 0.25 separates noise from terrain. Flat-to-flat: the pay stands,
// the shout dies — "amplitude over flat ground is not air over anything".
export const AIR_WORD_DROP = 0.25
export function airWordHolds(launchY, landY, planted, gapCrossed) {
    return gapCrossed === true || planted === true || Math.abs(launchY - landY) >= AIR_WORD_DROP
}

// deterministic mulberry32 stored as an integer counter in state
function rnd(s) {
    s.rng = (s.rng + 0x6d2b79f5) >>> 0
    let t = s.rng
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

export function makeGame(seed = 1, mode = 'run', stageIdx = 0) {
    // #3941 slice 7: the career stage. Stage 0 is the pre-slice-7 game —
    // default of every old call site, so both autopilot pins keep their exact
    // numbers. Junk stage indices clamp to 0 (levels.js clampStage), so a
    // hand-edited store can never index a missing stage.
    const stIdx = clampStage(stageIdx)
    const st = STAGES[stIdx]
    // #8161 — THE GATE: the east branch's cards drop into the district's own
    // ground — the district's drop-in seat on the roof butte where the 14 m
    // ramp lands. The plaza's cards keep the plaza's seat, byte-identical.
    // Same heading law both: +z, down the drop-in.
    // #7770 — the dispatch grows a third park: the quarry's cards drop on the
    // pit's own north rim apron. One map, one lookup — the seats live with
    // the fields they seat (park.js), the plaza's literal stays the fallback.
    // (The map's name stays off the seat vocabulary the slice-69 law walls
    // off in this file — physics pays nothing for seats.)
    const DROPIN_OF = { [PARK2.key]: DISTRICT_SEAT, [PARK3.key]: QUARRY_SEAT, [PARK4.key]: COMMONS_SEAT, [PARK5.key]: LOT_SEAT, [PARK6.key]: TERMINAL_SEAT, [PARK7.key]: YARDS_SEAT, [PARK8.key]: CREST_SEAT, [PARK9.key]: PARK9_SEAT, [PARK10.key]: PARK10_SEAT, [PARK11.key]: PARK11_SEAT, [PARK12.key]: PARK12_SEAT, [PARK13.key]: PARK13_SEAT }
    const seat = DROPIN_OF[st.park] ?? { x: 6, z: -31.5 }
    const s = {
        seed, mode, tick: 0, score: 0, done: false, won: false,
        phase: 'menu',            // menu | play | tumble | over
        x: seat.x, z: seat.z, y: groundHeightAt(seat.x, seat.z),
        // #10977 — the viaduct is the first park whose line does NOT run down
        // the drop-in: the deck rides east (+x), so its drop-in faces east too
        // (heading 0 = (cos 0, sin 0) = +x). A +z seat would roll the rider off
        // the deck's side edge onto the towpath before the line's first tick —
        // the seat law seats WHERE, the heading law faces the line.
        // #11081 — the baths' line runs the same way: the seat sits on the
        // tank's north lip (530, −9) and the rim rail rides east from 534 on
        // the same z — the rider faces +x and ollies onto the lip line.
        // #11141 — the campus' line runs the same way: the seat sits on the
        // quad's flat (578, −8) and the hall ramp's roll-on climbs east from
        // 582 on the same z — the rider faces +x and rolls onto the ramp.
        // #11297 — the crest's line runs the same way and the drop-in finally
        // faces it: the seat sits on the chain's axis (340, 0) where all three
        // switchback climbs align on-axis, and the cap chain + the arch at the
        // head of the climb ride east from 350 on the same z — the rider faces
        // +x and rolls onto the street's first climb with the whole staircase
        // (and the tour's closer) in the first cone. The old seat (340, −34)
        // faced the empty north horizon: a ray probe put zero hits in its 90 m
        // cone and the staircase read as floor at eye height.
        heading: st.park === PARK8.key || st.park === PARK11.key || st.park === PARK12.key || st.park === PARK13.key ? 0 : Math.PI / 2,
        speed: 3.0, vy: 0, air: false,
        lastSlope: 0,
        grind: null,             // {ri,t,vt,bal,drift,name,grab,grabT,trickle}
        stall: null,             // {ri,rt,t,bal,drift,trickle} — tail-in on a coping lip (#3289)
        manual: null,            // {t,spin,steer,dir,target,rot,hold} (slice 38 fields on commit)
        airTrick: null,          // {t,grab,flip,flipDir,spin,hold,rot,flipRot,flipTurns,flipHold}
        manualT: 0,
        grindCd: 0,
        lastRail: -1,          // RAIL LINE: ri of the rail the line last LEFT (-1 = none) — additive; old packs resume at the -1 default
        lastRailT: 0,          // RAIL LINE: seconds since that exit — the link window counts off it
        railLineN: 0,          // TRIPLE LINE: paid links in the current line (0 = none) — additive; old packs resume at 0
        airVXZ: 0,             // scratch: speed at the last launch (read falsy-safe; declared so the #3470 snapshot schema sees every field step() can carry)
        deadStopArm: false,    // #9077: the dead-stop escape's commitment — armed while a stalled rider on a slope keeps rolling toward the fall line; additive, old packs resume at the false default
        launchY: 0,            // y at the moment of launch — #3941 amplitude base
        airTop: 0,             // apex y so far this air — #3941 amplitude peak
        lastAir: null,         // last paid big air {tier, pts, rise} — the HUD can't over-promise
        sw: false,             // #3941 slice 3 — switch stance: land a rolled 180, tricks +25% until straightened
        charge: 0,             // #3941 slice 4 — special meter: paid commits deposit, liftoff at full spends it
        specialT: 0,           // seconds of ×2 remaining — 0 = no spell; the chip counts this exact clock down
        specialCount: 0,       // specials fired this run — the results screen can count the spells
        chal: 0,               // #3941 slice 5 — challenge routing: index of the next objective (CHALLENGES.length = tour done)
        revCount: 0,           // clean Reverts this run — the counter TWIN FLOW gates on
        // #3941 slice 7 — career stages: which ladder rung this run rides,
        // whether its tour crowned, and the live counters the new objective
        // gates read (each survives bails — the line dies, the progress stays).
        stage: stIdx,
        stageClear: false,
        railGrabCnt: 0, megaCnt: 0, stallCnt: 0, swTrickCnt: 0,
        gapArmed: false, overHole: false,
        chain: [],               // trick names this chain (uniques drive mult)
        chainPts: 0, chainClean: 0,
        bailT: 0,
        // #3941 slice 147 — the premium the LAST full tumble paid as a percent
        // (0..100). Set at the crash by bail(), zeroed by the rig save (the kit
        // absorbs the slam — it priced nothing); the wire only speaks it while the
        // phase is still 'tumble'. Additive: old packs read undefined → 0.
        fallRk: 0,
        // #3941 slice 148 — the points the LAST full tumble's ground took off
        // the bank (post-clamp, read = commit). Set at the crash, zeroed by the
        // kit save; the wire gates it on tumble like bailRisk. Additive.
        fallCut: 0,
        darePeak: 0,
        // #3941 slice 151 — the dwell simmer: seconds of hot steel (tell ≥
        // TELL_WARN) banked by both meters; the first SIZZLE_FREE are free,
        // then DWELL_GAIN a second, capped at SIZZLE_MAX. Burns at the slam
        // and the kit save with the peak. Additive: old packs read undefined → 0.
        dareSizzle: 0,
        // #3941 slice 153 — THE SIMMER'S KITCHENS: one purse, two stoves.
        // dareRailDwell / dareStallDwell count the loud dwell each steel meter
        // fed (the shared dareSizzle above still cooks BOTH — these only NAME
        // the dominant kitchen for the cash flash and the wire's dareSrc).
        // Burned at every zero site beside the simmer. Additive: old packs
        // read undefined → 0.
        dareRailDwell: 0, dareStallDwell: 0,
        // #3941 slice 218 — the balance-out hold: seconds of held quiet balance
        // (0 < tell < TELL_WARN) banked by both steel meters; the clean-ride
        // twin of the simmer. Burns at every zero site beside the simmer; pays
        // at the three clean detaches. Additive: old packs read undefined → 0.
        balOut: 0,
        // #3941 slice 149 — the LIVE danger percent the board stands on right
        // now (0..100): close × expensive. Written on every grind/stall tick,
        // zeroed the tick the line leaves the steel for good (attach, clean
        // detach, kit save, tumble recovery) — the wire riskTell speaks it only
        // while a line stands on rail, and bail() commits the last live number
        // as byte tell:<n>. Additive: old packs read undefined → 0.
        tell: 0,
        // rig winks (#3941 slice 20): the four rung units this run rides
        // (applyRig sets them — zeros = barefoot), the save still in the
        // pocket, and how many slams the lid has eaten this run.
        rig: { pop: 0, roll: 0, save: 0, land: 0 },
        saveLeft: 0,
        saveCnt: 0,
        saveBank: 0,
        // spot sentence (#3941 slice 21): armed by locking a spot rail, out
        // once the rider lands after it, paid the first manual that closes
        // the sentence in the same live chain. #slice 27: spotPts records
        // what the sentence actually paid once scaled by the line's depth.
        spotArmed: false, spotOut: false, spotDone: false, spotPts: 0,
        letters: {}, gapDone: false, goalsDone: { score: false, letters: false, gap: false },
        gemBits: 0, gemsAll: false, secretFound: false,   // #3246: optional objects
        timeLeft: mode === 'run' ? st.time : FREE_TIME,
        msg: null, msgT: 0,
        rng: seed >>> 0,
        events: [],             // drained by art/sound each frame
        camShake: 0,
        stats: { tricks: 0, bestChain: 0, grinds: 0 },
        aPrev: false, bPrev: false,
        // #8842 — the ↓ edge field: THE TRANSFER's press detector, the same
        // plumbing as aPrev/bPrev (private root state — never on stateOf).
        dPrev: false,
        // #3941 slice 141 — the compress clock (see COMPRESS_HOLD): held-time of
        // ↓, counted at the one site in step(), spent by tryLatch at the bite.
        cAge: 0,
        bankFlashT: 0, bankFlashPts: 0,
        // #3941 slice 148 — the red mirror of the bank flash: what the ground
        // just took off the bank (set at a priced crash, self-clearing).
        cutFlashT: 0, cutFlashPts: 0,
        // #3941 slice 151 — the green third of the flash slot: what a survived
        // dare just paid (set at the clean landing, self-clearing; bank > cut >
        // dare priority — the bill and the bank keep their flashes first).
        dareFlashT: 0, dareFlashPts: 0,
        // #3941 slice 153 — the flash's kitchen name: which meter's loud dwell
        // dominated the simmer when the dare cashed ('RAIL' | 'STALL' | 'BOTH'
        // | '' — no dwell to name). Set at the cash site, read by the cabinet.
        // Additive: old packs read undefined → ''.
        dareFlashSrc: '',
    }
    return s
}

function ev(s, e) { if (s.events.length < 24) s.events.push(e) }
function say(s, m, t = 1.6) { s.msg = m; s.msgT = t }

const UNIQUE_MULT_CAP = 10

// The switch multiplier and the special spell live in ONE place. While the
// stance holds, every trick commit pays +25%; while the spell burns, the
// (rounded) result doubles again — raw → ×1.25 → ×2 → chain mult on top.
// Callers that print a value print what addTrick RETURNED — read = commit
// (#3233 chip law), so no banner can over-promise, spell included.
const pay = (s, pts) => {
    if (s.sw) pts = Math.round(pts * SWITCH_BONUS)
    if (s.specialT > 0) pts *= SPECIAL_MULT
    return pts
}

function addTrick(s, name, pts) {
    pts = pay(s, pts)
    s.chainPts += pts
    if (!s.chain.includes(name)) s.chain.push(name)
    s.stats.tricks++
    // #3941 slice 4: every paid commit deposits charge — economy, not timers
    // (grind trickle and letters/gems never touch the meter). A Revert funds
    // double. Crossing the cap says READY once; the spell itself waits for a
    // liftoff (lift()), and refills during the spell are honest progress.
    if (s.charge < SPECIAL_MAX) {
        s.charge = Math.min(SPECIAL_MAX, s.charge + (name === 'Revert' || name === 'Mega Air' ? 2 : 1))
        if (s.charge >= SPECIAL_MAX) ev(s, 'special:ready')
    }
    // #3941 slice 7 — SWITCH ×2 counts paid trick commits made in stance.
    if (s.sw) s.swTrickCnt++
    ev(s, `trick:${name}:${pts}`)
    chalCheck(s)   // counter objectives (spell/switch/stall/rail… ) close the tick they complete
    return pts
}

// One choke for every liftoff — ollie, stall pop, grind exits, drop-away
// crests: stamp the amplitude base (#3941 slice 1) and spend a full meter on
// the spell (#3941 slice 4). Charging happens only at commits, so READY can
// flash on the ground, but the FIRE is always the start of an air.
function lift(s) {
    s.launchY = s.y; s.airTop = s.y
    if (s.charge >= SPECIAL_MAX) {
        s.charge = 0; s.specialT = SPECIAL_T; s.specialCount++
        say(s, 'SPECIAL! SCORE ×2', 2)
        ev(s, 'special')
        chalCheck(s)   // CAST A SPELL closes the tick the spell fires (#3941 slice 7)
    }
}
function mult(s) { return Math.min(s.chain.length + 1, UNIQUE_MULT_CAP) }

function bank(s) {
    if (s.chain.length === 0) return
    const pts = Math.round(s.chainPts * mult(s))
    s.score += pts
    s.stats.bestChain = Math.max(s.stats.bestChain, pts)
    // #9000 (grind-city squad slice — lane c): THE LINE NAMES ITS TRICKS —
    // the float carries the chain's own names (the wire's order, the sheet's
    // ◆ shape) beside the count and the multiplier, instead of a bare count.
    // The names were always on the wire (addTrick pushes them, the trick:
    // events spoke them) — the float only kept the length. A presentation
    // read of existing wire state: hashState, RUN_V and the replay frozen.
    say(s, `+${pts}  x${mult(s)}  ${s.chain.map((n) => n.toUpperCase()).join(' ◆ ')} ${s.chain.length}-TRICK LINE`)
    ev(s, `bank:${pts}`)
    s.bankFlashT = 1.2; s.bankFlashPts = pts
    s.chain = []; s.chainPts = 0; s.chainClean = 0
    s.spotArmed = false; s.spotOut = false       // banking ends the sentence too (#21)
    // SAVE BANKS (#3941 slice 23): clean lines fund the pocket — pads deposit
    // a slam-save fraction per unit on every bank; a full bank buys one more
    // save. Barefoot deposits nothing (zero units, zero bank, pocket frozen).
    if (s.rig.land > 0 && s.saveLeft < SAVE_MAX) {
        s.saveBank += s.rig.land * RIG_BANK
        if (s.saveBank >= 1) {
            s.saveBank -= 1
            s.saveLeft = Math.min(s.saveLeft + 1, SAVE_MAX)
            say(s, `PADS BANKED +1 SAVE — ${s.saveLeft} IN THE POCKET`)
            ev(s, 'savebank')
        }
    }
    checkGoals(s)
}

function checkGoals(s) {
    if (s.mode !== 'run') return
    if (!s.goalsDone.score && s.score >= SCORE_GOAL) {
        s.goalsDone.score = true; s.score += 2500; say(s, 'GOAL! SCORE TARGET +2500'); ev(s, 'goal:score')
    }
    if (!s.goalsDone.letters && LETTERS.every(l => s.letters[l.k])) {
        s.goalsDone.letters = true; s.score += 2500; say(s, 'GOAL! S-K-A-T-E +2500'); ev(s, 'goal:letters')
    }
    if (!s.goalsDone.gap && s.gapDone) {
        s.goalsDone.gap = true; s.score += 2500; say(s, 'GOAL! GAP OF THE DAY +2500'); ev(s, 'goal:gap')
    }
    if (LETTER_SATISFIED(s) && s.goalsDone.score && s.goalsDone.gap) {
        s.score += 10000; s.won = true; s.done = true; s.phase = 'over'
        say(s, 'ALL GOALS! YOU RULE! +10000', 3)
        ev(s, 'win')
    }
}
const LETTER_SATISFIED = s => s.goalsDone.letters || LETTERS.every(l => s.letters[l.k])

// The one site a challenge objective closes. Raw score — outside pay(), so the
// spell and the stance never scale it (slice 3's economy law); run mode only,
// like the SKATE goals. Each closing says its own name on the msg channel and
// emits `chal:<idx>:<pts>`; the third close adds the tour bonus and emits
// `chal:done:<pts>` exactly once (chal only ever passes through the length).
// #3941 slice 7: the crown also stamps `stage:<n>:clear` — the cabinet reads
// that event as the unlock and persists the ladder (levels.js).
function chalMet(s) {
    if (s.mode !== 'run') return
    const c = tourOf(s)[s.chal]
    if (!c) return
    s.score += c.pts
    say(s, `CHALLENGE ${s.chal + 1}/3 — ${c.name} +${c.pts}`, 2.5)
    ev(s, `chal:${s.chal}:${c.pts}`)
    s.chal++
    if (s.chal === tourOf(s).length) {
        s.score += CHALLENGE_BONUS
        say(s, `CHALLENGE COMPLETE! +${CHALLENGE_BONUS}`, 3)
        ev(s, `chal:done:${CHALLENGE_BONUS}`)
        s.stageClear = true
        ev(s, `stage:${s.stage}:clear`)
    }
}

// ── CAREER STAGES (#3941 slice 7) ──────────────────────────────────────────
// Which tour this run rides, and the live count toward an objective id. Gates
// read COUNTERS, not one-shot events: the line can bank the gem, burn the
// spell or throw the mega early, and when its objective becomes active the
// progress is still there — sequential never traps the player. Every
// counter survives bails like the stance and the slice-5 tour did.
export const tourOf = (s) => STAGES[clampStage(s.stage ?? 0)].objs

const objCount = (s, id) => ({
    gapAir: s.gapDone ? 1 : 0, twinRev: s.revCount, roofMega: s.megaCnt,
    secret: s.secretFound ? 1 : 0, spell: s.specialCount, railGrab: s.railGrabCnt,
    switch2: s.swTrickCnt, stall2: s.stallCnt, mega2: s.megaCnt,
    // slice 166 — the ladder's ×2/×3 rungs: new gates, the SAME counters
    // (no new sim state — RUN_V, pins and the replay wire stay frozen).
    spell2: s.specialCount, rev3: s.revCount, grab2: s.railGrabCnt,
    switch3: s.swTrickCnt, stall3: s.stallCnt, mega3: s.megaCnt,
    // slice 168 — THE FINAL CARD: the capstone gates read the SAME state.
    // The sentence gate reads spotDone, the flag slice 21 already keeps —
    // still zero new sim state, RUN_V stays frozen at 12.
    cardRev: s.revCount, cardGrab: s.railGrabCnt, cardLine: s.spotDone ? 1 : 0,
}[id] ?? 0)

// Landing-context gates (ctx is stamped by land() only): slice 5's law is that
// objective 1 closes on a PAID air whose SAME landing cleared the gap — that
// pairing lives in the tick, so it can't be a run-long counter. roofMega is
// "a MEGA landed"; mega2 just wants two of them (counter).
const OBJ_CTX = {
    gapAir: (s, x) => x.gap === true && x.paidAir === true,
    roofMega: (s, x) => x.mega === true,
}

// The single close-check. Counter objectives evaluate on their live totals;
// context objectives only ever close inside land()'s tick. Sequential law:
// only the ACTIVE objective is consulted, exactly once per call.
function chalCheck(s, ctx = null) {
    if (s.mode !== 'run') return
    const c = tourOf(s)[s.chal]
    if (!c) return
    if (OBJ_CTX[c.id]) { if (ctx && OBJ_CTX[c.id](s, ctx)) chalMet(s); return }
    if (objCount(s, c.id) >= (OBJ_TARGETS[c.id] ?? 1)) chalMet(s)
}

// Progress for the HUD chip — the same table the close reads (read = commit,
// #3233): what the chip counts is exactly what the payout gates by.
export const objProgress = (s) => {
    const c = tourOf(s)[s.chal]
    if (!c) return null
    return { id: c.id, have: Math.min(OBJ_TARGETS[c.id] ?? 1, objCount(s, c.id)), need: OBJ_TARGETS[c.id] ?? 1 }
}

// ── gems + secret spot (#3246) — optional, never part of the win law ──────
export const GEM_ALL = (1 << GEMS.length) - 1
export const gemCount = b => { let n = 0; while (b) { n += b & 1; b >>= 1 } return n }
const GEM_R = 1.2
const GEM_DY = 2.2
const GEM_RUN_BONUS = 1500
const SECRET_BONUS = 250

// SPOT LINE (#3941 slice 21): the genre's sentence — lock a rail at the spot,
// land out of it, put a manual down — pays raw, once per run. The gem-run law
// applies unchanged: money outside pay(), so the stance and the spell never
// scale it; it is the run's, never banked; and it is optional — the win law
// never needs the spot. The sentence lives or dies with the chain: a bank
// between the grind and the manual ends it, and a bail always does.
// #3941 slice 27 (THE LINE PAYS ITS DEPTH): the sentence rides the line it
// closes — the payout multiplies by the unique tricks already standing in the
// live chain at the manual, capped at the same UNIQUE_MULT_CAP the chain bank
// uses. The bare sentence (chain = the grind alone) pays exactly its raw 600,
// so the base and the gem law stay whole; a grab into the rail pays ×2, a
// flip/spin plus a grab pays ×3, and twelve deep pays the cap. The multiplier
// counts chain DEPTH only — stance and spell still never touch it.
export const SPOT_LINE_PTS = 600
export const spotScale = (s) => Math.min(Math.max(1, s.chain.length), UNIQUE_MULT_CAP)

function collectPretty(s) {
    for (let i = 0; i < GEMS.length; i++) {
        if (s.gemBits & (1 << i)) continue
        const g = GEMS[i]
        if (Math.hypot(s.x - g.x, s.z - g.z) < GEM_R && Math.abs(s.y - g.y) < GEM_DY) {
            s.gemBits |= 1 << i
            s.score += GEM_PTS
            say(s, `GEM +${GEM_PTS}`)
            ev(s, 'gem')
            if (!s.gemsAll && s.gemBits === GEM_ALL) {
                s.gemsAll = true
                s.score += GEM_RUN_BONUS
                say(s, `GEM RUN! ALL ${GEMS.length} +${GEM_RUN_BONUS}`, 3)
                ev(s, 'gems:all')
            }
        }
    }
    // the secret bowl: reward for skaters who leave the map they can see
    if (!s.secretFound && Math.hypot(s.x - SECRET.x, s.z - SECRET.z) < SECRET.r && s.y < SECRET.floor + 1.2) {
        s.secretFound = true
        s.score += SECRET_BONUS
        say(s, 'OFF THE MAP! SECRET SPOT +250', 3)
        ev(s, 'secret')
        chalCheck(s)   // OFF THE MAP closes the tick the bowl is found (#3941 slice 7)
    }
}

function bail(s, why) {
    if (s.phase !== 'play') return
    // rig wink (#3941 slice 20): a lid in the pocket eats ONE slam per run —
    // the chain still dies (the rules are the rules), but the rider keeps
    // their feet: a short scramble instead of the full tumble, spent until
    // the next run. The save still shakes the cam and clacks its own sound.
    if (s.saveLeft > 0) {
        s.saveLeft -= 1   // one save cashes one slam (#23) — the pocket keeps the rest
        s.saveCnt++
        s.grind = null; s.stall = null; s.manual = null; s.airTrick = null; s.air = false
        s.chain = []; s.chainPts = 0; s.chainClean = 0
        s.spotArmed = false; s.spotOut = false   // the sentence dies with the line (#21)
        s.phase = 'tumble'; s.bailT = RIG_SAVE_T   // flat by law (#3941 slice 147): the kit absorbs the slam at any height — the save reads no table
        s.fallRk = 0                                // …and pays nothing: the wire has no premium to name (#3941 slice 147)
        s.fallCut = 0                               // …nor the ground's bill: the kit absorbs the slam AND its cut (#3941 slice 148)
        s.tell = 0                                // …nor a warning: the kit eats the slam whole, so the rail never got to tell you (#3941 slice 149)
        s.darePeak = 0                            // …and no dare: a scramble cashes nothing (#3941 slice 150 — the kit absorbs the slam, its bill, its warning AND its dare)
        s.dareSizzle = 0                          // …nor a simmer: the kit eats the whole ride, premium and all (#3941 slice 151)
        s.dareRailDwell = 0; s.dareStallDwell = 0 // …nor the kitchens' names: the kit eats the attribution whole too (#3941 slice 153)
        s.balOut = 0                          // …nor the hold: the kit eats the balanced ride whole too (#3941 slice 218)
        s.speed = 0; s.vy = 0
        s.camShake = 0.45
        say(s, s.saveLeft > 0 ? `SAVE — ${s.saveLeft} MORE IN THE POCKET` : 'SAVE — THE KIT TOOK IT!')
        ev(s, 'save')
        return
    }
    // #3941 slice 147 — HIGH FALLS TAKE THEIR TIME: the same table the sparks
    // pay (145) and the meters bite with (146), read the same way — the board's
    // own height — at the tick of the crash, pays the tumble clock. One table,
    // one currency, five spends: what pays 1.9× falls 1.9× longer, and the roof
    // that pays 67 falls 1.667×. (The park's currency is height above plaza —
    // slice 145 canonized the roof's 67; a slam that lands on raised concrete at
    // 3.2 m pays that altitude too, honest in the same money.) s.y here is the
    // rail height of the bail tick (the grind/stall branches pin it before the
    // bail fires; land() bails at ground height). The run clock drains during
    // tumble, so a deckedge wash costs 1.9× the plaza's time; under the floor
    // rk = 1.0 and the tumble is the byte-exact old 1.15.
    const rk = lipPay(s.y)
    // #3941 slice 148 — GROUND TAKES ITS CUT: read the bill while the line is
    // still ALIVE — mult counts the chain and chainPts holds its raw sparks,
    // both die two lines below. The bank pays (rk − 1)× the dead line's worth,
    // clamped to the till: the ground never takes more than the purse holds
    // (pack law score ≥ 0), and plaza rk 1.0 bills exactly zero, byte-exact.
    const cut = Math.min(s.score, Math.max(0, Math.round(s.chainPts * mult(s) * (rk - 1))))
    s.score -= cut
    s.phase = 'tumble'; s.bailT = BAIL_T * rk
    s.fallRk = Math.round((rk - 1) * 100)   // the percent the clock just paid, on the state where the wire can speak it (read = commit)
    s.fallCut = cut                          // the points the ground just took, same rule (read = commit, post-clamp)
    s.darePeak = 0                           // #3941 slice 150 — the crash burns the dare it failed to survive: a slam can never cash the ride that slammed
    s.dareSizzle = 0                         // #3941 slice 151 — …and burns the simmer with it: a stale dwell can never leak into the next dare
    s.dareRailDwell = 0; s.dareStallDwell = 0 // #3941 slice 153 — …and burns the kitchen names with it: a stale attribution can never leak into the next dare
    s.balOut = 0                           // #3941 slice 218 — …and burns the hold with it: a washed line pays nothing, byte-exact
    s.grind = null; s.stall = null; s.manual = null; s.airTrick = null; s.air = false
    s.lastRail = -1; s.lastRailT = 0; s.railLineN = 0         // RAIL LINE — the line dies with the bail: a slam never links steel
    // #9234 — the eighth rider: the slam refuses its own toll on the chain — the
    // fourth sig's verb, and the roster's chain fate: the chain died at EVERY
    // slam ("the rules are the rules", spoken twice — the kit's save and the
    // ground's bill) and no rider refused it. The eighth rider's one factor refuses a
    // share of that death at the GROUND bail: the sparks pay the refused share's
    // toll (chainPts × (1 − chainKeep), rounded), the line's RECORD — its
    // names, its multiplier — stands, and the bank clock restarts as it always
    // did (the slam interrupted the run; the rider gets the window back).
    // Refusal only, never a gift: chainKeepOf reads 1 off every rig without the
    // key (the seven other personas, every pinned line and every frozen stream
    // die byte-identically), the factor is strictly in (0, 1) — the chain never
    // survives whole — the ground's cut read the LIVING chain above (slice 148
    // never moves), and the save path stays the helmet's law (a persona never
    // touches it). The event + the pill are the verb's own tell; the sim adds
    // no state for it.
    s.chainClean = 0
    const chainF = chainKeepOf(s.rig)
    let chainHeld = false
    if (chainF < 1 && s.chain.length > 0 && Math.round(s.chainPts * (1 - chainF)) > 0) {
        s.chainPts = Math.round(s.chainPts * (1 - chainF))
        chainHeld = true
        ev(s, 'chain:hold')
    } else {
        s.chain = []; s.chainPts = 0
    }
    s.spotArmed = false; s.spotOut = false       // the sentence dies with the line (#21)
    s.speed = 0; s.vy = 0
    s.camShake = 1
    // #10633 — the words slice: the pill's "CHAIN HOLDS ×N" was the forge's
    // shorthand for the eighth rider's refused death. A stranger mid-slam
    // reads "WHAT JUST HAPPENED" — the line now says it: the chain survives at ×N.
    say(s, (rk > 1 ? (cut > 0 ? `${why} ×${rk.toFixed(1)} — GROUND TAKES ${cut}` : `${why} ×${rk.toFixed(1)}`) : why) + (chainHeld ? ` — CHAIN SURVIVES AT ×${mult(s)}` : ''))   // the pill wears the premium it just paid, the bill when the ground collected one and (#9234) the chain the eighth rider's refusal left standing; plaza text stays bare
    if (cut > 0) { s.cutFlashT = 1.2; s.cutFlashPts = cut }   // the red mirror of the bank flash — money leaving (#3941 slice 148)
    ev(s, 'bail')
    ev(s, `fall:${s.fallRk}`)   // read = commit — the byte carries the premium the clock just paid (0..100); fall:0 is a plaza slam, priced nothing
    ev(s, `cut:${cut}`)         // read = commit — the byte carries the points the ground actually took (post-clamp); cut:0 paid nothing
    ev(s, `tell:${s.tell || 0}`)   // #3941 slice 149 read = commit — the byte carries the LAST warning the rail spoke while the line stood on steel (0..100, close × expensive). 0 = never in danger (never on rail, dead steady, or plaza steel the table prices free); the kit save branch returns before this line — a slam the kit ate warns nothing
}

const LETTER_R = 1.5

// Coping-lip proximity (#3289): the stall zone. Reuses the same rail maths as
// the grind latch — no new physics surface. Decks sit ~0.7 m under their
// coping, pipe lips ~0.06, so the vertical reach is 0.75.
function lipNear(s) {
    for (let ri = 0; ri < RAILS.length; ri++) {
        const r = RAILS[ri]
        if (r.kind !== 'coping') continue
        const c = railClosest(r, s.x, s.z)
        if (c.d > LIP_LL || c.t <= 0.05 || c.t >= 0.95) continue
        const p = railAt(r, c.t)
        if (Math.abs(s.y - p.y) > LIP_DY) continue
        return { ri, rt: c.t }
    }
    return null
}

// A grind grab pays once held long enough — mashing B never commits (#3289).
function commitGrindGrab(s) {
    const g = s.grind
    if (!g || !g.grab) return
    if (g.grabT >= GRAB_COMMIT_T) {
        s.railGrabCnt++   // HOLD THE LINE counts held rail grabs (#3941 slice 7)
        const paid = addTrick(s, g.grab, TRICK_PTS[g.grab])
        say(s, `${g.grab.toUpperCase()} GRAB +${paid}`)
    }
    g.grab = null; g.grabT = 0
}

function land(s) {
    const at = s.airTrick
    s.air = false
    // #3941 slice 217 (#7901) — THE FUMBLE BITES: the line has died here
    // silently since the RAIL LINE era; now a LIVE line (a paid link
    // standing) announces its own death — the fall is the tell, the risk
    // made felt. A line at zero says nothing (nothing was built), and a bail
    // speaks for itself (the chain dies with it — THPS law, untouched). The
    // trick chain still banks on its own clock: only the LINE is the loss.
    if (s.railLineN >= 1) { say(s, 'LINE LOST'); ev(s, 'linelost') }
    s.lastRail = -1; s.lastRailT = 0; s.railLineN = 0         // RAIL LINE — concrete breaks the link: the law is steel to steel
    let bailedAir = false
    if (at) {
        // rig wink (#3941 slice 20): paid pads widen both bail margins — a
        // near-landed flip or spin survives instead of eating concrete.
        // Surviving ≠ completing: the switch law keeps its own 145°
        // (landsSwitch never reads the rig), so pads can't fake a stance.
        const padDeg = s.rig.land * RIG_LAND
        const flipCap = FLIP_DEG * (at.flipTurns || 1)
        if (at.flip !== 0 && Math.abs(at.flipRot) < flipCap - FLIP_SLACK - padDeg) bailedAir = true
        if (!bailedAir && Math.abs(at.spin) > 0 && Math.abs(at.rot) < Math.abs(at.spin) - 35 - padDeg) bailedAir = true
        if (!bailedAir) {
            // #3941 slice 41 — the name the rider authored sets the price; the
            // paid toast speaks it at the moment it banks (read = commit).
            // HALFCAB (#3941 slice 121): `cab` is the STRAIGHTENING commitment
            // — the stance is switch AND this very landing satisfies landsSwitch.
            // The speed here is the EXACT post-landing conversion the stance flip
            // reads below (`max(speed·0.94, |airVXZ|)`; nothing touches s.speed
            // between these lines), so the word can only fire where the stance
            // actually commits — too slow to straighten is too slow to name.
            const landSpeed = Math.max(s.speed * 0.94, Math.abs(s.airVXZ || s.speed))
            const cab = s.sw && landsSwitch(at.spin, at.rot, landSpeed)
            if (at.grab) { const paid = addTrick(s, at.grab, grabPts(at.grab)); say(s, `${at.grab.toUpperCase()} GRAB +${paid}`) }
            if (Math.abs(at.spin) > 0) addTrick(s, landSpinName(at.spin, cab), spinPts(at.spin))
            if (at.flip !== 0) {
                // #9000 (grind-city squad slice — lane c): THE FLICK NAMES
                // ITSELF — the composed word (slice 119/120's flipName) finally
                // speaks on the msg channel at the commit it pays, the same
                // voice the grabs use one line up, and read = commit: the
                // banner wears exactly what addTrick returned. The rail latch
                // stays quiet by design — a latch's own voice is the grind
                // name (#8901) — and the named bank float carries the latch
                // flip at bank time.
                const fname = flipName(at.flipTurns || 1, at.flipDir, at.nollie, cab)
                const paid = addTrick(s, fname, flipPts(at.flipTurns || 1, at.nollie))
                say(s, `${fname.toUpperCase()} +${paid}`)
            }
        }
        s.airTrick = null
    }
    if (bailedAir) { bail(s, 'BAILED — landed it short'); return }
    // THE WALL HOLDS ITS LINE (#9011) — the snap's own voice (the issue's law):
    // an air ending inside a closed wall's body bails into it — the tumble the
    // ground already owns — instead of being set over the top. The grounded
    // follow carries the same law; this is the airborne half (the reproduction's
    // measured ollie-into-the-band case). The sill stays floor — peak field 0.5,
    // under the body line — and the wall must BE the ground here (never max()'d
    // over by another field): the open notch's route is untouched, byte-exact.
    const h = groundHeightAt(s.x, s.z)
    const wf = wallFieldHeight(s.x, s.z)
    if (wf >= WALL_BODY_H && h === wf) { bail(s, 'THE WALL HOLDS ITS LINE'); return }
    s.y = h
    // #3941 slice 150 — THE DARE PAYS: this line is the CLEAN side of the landing —
    // an air bail returned above, and bail() zeroes the peak at every crash and at
    // the kit save — so reaching here on two feet means the ride came home. The
    // mirror of slice 148's bill: the ground takes (rk − 1)× the dead line when a
    // hot ride washes; the bank pays DARE_GAIN× the ride's HOTTEST meter when the
    // same dare is survived. TELL_WARN is the arming line — the dare starts where
    // the metal speaks (plaza never arms, never pays, byte-exact). The peak is
    // consumed on the tick it cashes: one dare, one purse.
    if (s.darePeak >= TELL_WARN) {
        const dare = Math.round(s.darePeak * DARE_GAIN + simmerPts(s))   // #3941 slice 151 — the ride pays its peak PLUS the dwell it simmered: the wire spoke this same number through the air (read = commit)
        s.score += dare
        say(s, `DAREDEVIL +${dare}`)
        ev(s, `dare:${dare}`)   // read = commit — the byte carries exactly what landed in the till, and it equals the wire dare the air spoke
        s.dareFlashT = 1.2; s.dareFlashPts = dare   // the green third of the flash slot — money in from survived danger (#3941 slice 151)
        s.dareFlashSrc = dareSrcOf(s)               // #3941 slice 153 — the flash names the dominant kitchen (the purse is one; this is its voice, never its price)
        // #3941 slice 155 — THE PURSE BUYS SPEED: the byte the till took buys
        // the roll — the same honesty the rung kick holds (slice 135/136): the
        // kick is a pure function of the paid byte, double-clamped at MAXV, and
        // the voice rides the APPLIED delta, never the nominal gift. The pay
        // site is the clean side by construction — a bail returned above and
        // both burn paths zeroed the peak, so this line only ever runs for a
        // dare that came home on two feet.
        const vPre = s.speed
        s.speed = Math.min(MAXV, s.speed + Math.min(DARE_KICK_CAP, DARE_KICK_BASE + dare * DARE_KICK_RATE))
        const applied = s.speed - vPre
        if (applied > 0) ev(s, `darekick:${applied.toFixed(2)}`)
    }
    s.darePeak = 0
    s.dareSizzle = 0   // one dare, one purse: the simmer is consumed on the tick it cashes (or dies unpaid) with the peak (#3941 slice 151)
    s.dareRailDwell = 0; s.dareStallDwell = 0   // #3941 slice 153 — one dare, one purse, one naming: the kitchens' counters die with it
    s.balOut = 0   // #3941 slice 218 — one purse discipline: the hold dies with the dare's consumption (it paid at the detach by construction — this is the belt)
    // gap resolution: cleared the trench without touching it (#10960 — the
    // trench counts only when the player THEMSELVES put the board over it:
    // a drop-in coast is the terrain's drop-away launch (airTrick.launch —
    // "terrain, not a player", the slice-28 law), and a coast pays nothing,
    // never a performed-line bank that clears RUN 01's 1200 goal on its own;
    // a jump the player threw — an ollie, a plant, a named trick (Indy + Gap,
    // as today) — still pays. The gate reads the launch mark on the very
    // airTrick this landing cashed above, so the terrain can never bank the
    // line the player did not throw).
    let gapThis = false
    if (s.gapArmed) {
        s.gapArmed = false
        const gapThrown = !!(at && !at.launch)
        if (s.overHole && s.z >= GAP.z1 - 1.2 && gapThrown) {
            s.gapDone = true
            const paid = addTrick(s, 'Gap', TRICK_PTS.Gap)
            say(s, `GAP! +${paid}`)
            ev(s, 'gap')
            checkGoals(s)
            gapThis = true
        }
    }
    s.overHole = false
    // BIG AIR (#3941 slice 1): the launch's amplitude cashes out on a clean
    // touchdown — pump speed pays, rides the chain like any other trick.
    // The pay uses the same 2-decimal rise the HUD chip shows (manual-chip
    // law #3233): what the player reads is exactly what the sim commits.
    // #12654 — the PAY is the terrain's, the WORD is the board's: the points,
    // the lastAir stamp and the bigair/megair events are byte-identical on
    // every landing (the settled momentum economy keeps its pins), but the
    // shout — the toast AND the cabinet's corner-stack callout, which reads
    // the `airword` wire this tick emits — stands only where the board was
    // over something: the proved gap, a performed plant, or ground that
    // changed level under the board (airWordHolds above). Flat-to-flat pays
    // and says nothing.
    const amp = bigAir(Math.round((s.airTop - s.launchY) * 100) / 100)
    if (amp) {
        const airWord = airWordHolds(s.launchY, s.y, at !== null && at.plant === true, gapThis)
        const paid = addTrick(s, amp.tier, amp.pts)
        s.lastAir = { tier: amp.tier, pts: paid, rise: Math.round((s.airTop - s.launchY) * 100) / 100 }
        if (airWord) say(s, `${amp.tier.toUpperCase()} +${paid}`)
        ev(s, amp.tier === 'Mega Air' ? 'megair' : 'bigair')
        if (airWord) ev(s, 'airword')
        // CHALLENGE #1 closes on a PAID air whose same landing cleared the
        // gap; CHALLENGE #3 on any MEGA — in this park the only honest 1.9 m
        // launch is the roof-deck crest (grindcheck pins the bot lines throw
        // neither, so attract stays byte-identical). #3941 slice 7: the close
        // decision moved to the end-of-land chalCheck (stage-aware gates);
        // this counter additionally feeds DOUBLE DECKER (stage 2).
        if (amp.tier === 'Mega Air') s.megaCnt++
    }
    // WALL PLANT pays (#3941 slice 35): the plant cashes at a CLEAN landing —
    // a bail returned from land() above before this line — through the single
    // pay() choke (stance/spell ride it; read = commit, #3233), raw money
    // = TRICK_PTS base + 30 per m/s of climb carried into the wall.
    if (at && at.plant) {
        const paid = addTrick(s, 'WallPlant', at.plantPts)
        say(s, `WALL PLANT +${paid}`, 2)
        ev(s, 'plant:paid')
    }
    s.manualT = MANUAL_GRACE   // grace window counted down in grounded step
    ev(s, `land:${Math.min(9, Math.abs(s.vy)).toFixed(1)}`)
    s.vy = 0
    // convert downhill momentum along slope
    const g = groundGradAt(s.x, s.z)
    const fx = Math.cos(s.heading), fz = Math.sin(s.heading)
    s.speed = Math.max(s.speed * 0.94, Math.abs(s.airVXZ || s.speed))
    s.lastSlope = g.gx * fx + g.gz * fz
    // REVERT (#3941 slice 2): a trick landed on a transition while rolling is
    // the genre's connective verb — it pays as its own unique AND restarts the
    // bank clock, so the line flows rails→ramp→air instead of banking out the
    // moment the board touches. No new inputs: the landing is the input.
    // #3941 slice 42 — REVERT OFF THE PLANT: the roll floor is waived for a
    // plant landing. The plant already bought its height with speed (`speed *=
    // PLANT_KEEP` at the press, so a pumped ~4 m/s climb leaves the wall near
    // 1.9 m/s — under REVERT_SPEED by construction), and every classic reverts
    // a wallride on the roll-off, not at cruise speed. Charging the floor here
    // a second time is what made plant→revert a rare fluke. A plant still has
    // to land ON a transition (the wall face), so the floor only disappears for
    // the verb that paid for it; every other revert keeps the 4 m/s floor.
    const landedTrick = amp !== null ||
        (at !== null && (at.grab !== null || at.flip !== 0 || Math.abs(at.spin) > 0 || at.plant === true))
    const plantOff = at !== null && at.plant === true
    if (landedTrick && (plantOff || s.speed >= REVERT_SPEED) && isTransition(s.lastSlope)) {
        const paid = addTrick(s, 'Revert', TRICK_PTS.Revert)
        say(s, `REVERT +${paid}`)
        ev(s, 'revert')
        s.chainClean = 0
        // CHALLENGE #2 — flow twice. The counter is per-run and survives bails
        // (like the stance); only clean transitions feed it. Slice 7: the close
        // itself rides the end-of-land chalCheck.
        s.revCount++
    }
    // SWITCH (#3941 slice 3): a completed 180 landed while rolling flips the
    // stance — you land fakie, and the board keeps riding switch until another
    // rolling 180 straightens it. The toggle lands AFTER this landing's own
    // payouts: the trick that flipped is paid raw; +25% starts next trick.
    // Rail latches never pass through land(), so a latch is not a landing.
    // #3941 slice 121: the STRAIGHTENING branch is the HALFCAB commitment —
    // pay() read the same landsSwitch at the same speed and named the tricks.
    if (at && landsSwitch(at.spin, at.rot, s.speed)) {
        s.sw = !s.sw
        if (s.sw) { say(s, 'SWITCH! TRICKS +25%', 2); ev(s, 'switch') }
        else { say(s, 'STRAIGHTENED', 1.4); ev(s, 'straighten') }
    }
    // SPOT LINE lands out (#3941 slice 21): the first touchdown after a spot
    // grind is the sentence's middle beat. Latches never pass through land(),
    // so this only ever fires after the rail has actually been left.
    if (s.spotArmed && !s.spotOut) s.spotOut = true
    // #3941 slice 7 — landing-context objectives: GAP BIG AIR wants the paid
    // air AND the clean gap in THIS tick (the pairing lives in the landing);
    // ROOF MEGA wants a MEGA touchdown. Sequential + raw pay unchanged.
    chalCheck(s, { gap: gapThis, paidAir: amp !== null, mega: amp !== null && amp.tier === 'Mega Air' })
    checkGoals(s)
}

function tryLatch(s, input) {
    if (s.vy > 0.6 || s.grindCd > 0) return
    // #8520 — the ollie approach (slice 28): launch air is terrain — never latches.
    if (s.airTrick && s.airTrick.launch) return
    for (let ri = 0; ri < RAILS.length; ri++) {
        const r = RAILS[ri]
        const c = railClosest(r, s.x, s.z)
        if (c.d > GRIND_LL) continue
        if (c.t <= 0.03 || c.t >= 0.97) continue   // never latch at a rail tip
        const p = railAt(r, c.t)
        // #3941 slice 28 — lip rails catch a rider rolling the deck they cap
        // (extra downward reach covers the mount height); every other rail keeps
        // the symmetric apex window exactly as before. One test, one flag.
        const dyDown = r.lip ? GRIND_DY + LIP_DOWN : GRIND_DY
        if (s.y - p.y > GRIND_DY || p.y - s.y > dyDown) continue
        const L = railLen(r)
        const rx = (r.bx - r.ax) / L, rz = (r.bz - r.az) / L
        const fx = Math.cos(s.heading), fz = Math.sin(s.heading)
        const along = s.speed * (fx * rx + fz * rz)
        const travel = Math.sign(along) || 1
        if (Math.abs(along) < 1.6) continue
        const ang = Math.acos(Math.min(1, Math.abs(fx * rx + fz * rz))) * 180 / Math.PI
        // #3941 slice 91 — WHICH SIDE THE RAIL CAME FROM: the sign of the
        // skater→rail offset projected onto the rider's local +z (rig frame:
        // +x = velocity, +z = (−sin h, cos h); poseSkater's g.rotation.y =
        // −heading makes that exact, pinned by the slice-90 compose law).
        // `side` stores the RAIL's side as the rider sees it: lat > 0 means the
        // skater sits at +z of the line, so the rail is at −z ⇒ side = −1.
        // deckTilt = side·LEAN then drops the deck edge toward the rail
        // (rotation.x > 0 sinks the +z edge — pinned numerically by slice-91
        // laws). Presentation only — physics, RNG and scores never read it.
        const ox = s.x - p.x, oz = s.z - p.z
        const lat = -ox * Math.sin(s.heading) + oz * Math.cos(s.heading)
        // #3941 slice 140 — STOMP THE LATCH (doctrine at RAIL_TOLL/STOMP_KEEP).
        // ↓ held at the bite absorbs most of the toll. Three forks, each with a
        // reachable domain, so none is decoration: mid-manual (a balancing leg
        // cannot absorb — manuals carry into the air here), mid-nollie (the stamp
        // at commit is this leg's job already), and no-↓ (bare latch pays full).
        // The grind object stays byte-identical for bare latches — the stomp
        // flag is spread in ONLY on a hit — so every pinned attract line stands.
        // #8801: the parameter is the whole pad now (was `down` alone) — the
        // slide fork below reads the same input the stomp does; the stomp's own
        // law is untouched.
        const stomp = !!input.down && !s.manual && !(s.airTrick && s.airTrick.nollie)
        // #3941 slice 141 — THE COMPRESS WINDOW (doctrine at COMPRESS_HOLD/
        // COMPRESS_FADE): the refusal is priced by FRESHNESS. credit = compress
        // Fresh of the held-age at the bite; the refund spans from the rail's OWN
        // base up to the shared ceiling (slice 142 re-anchor: the span starts at
        // steelToll(r), which equals RAIL_TOLL byte-exactly on standard rails, so
        // every pin cut on the old [RAIL_TOLL, STOMP_KEEP] interval stands).
        const fresh = stomp ? compressFresh(s.cAge || 0) : 0
        // #3941 slice 142 — THE RAIL SELLS ITS OWN STEEL (doctrine at STEEL_COPING/
        // STEEL_DECK): the bare share is the steel's toll; ↓ refuses across the same
        // window to the same STOMP_KEEP ceiling — legs, not steel, do the absorbing.
        const base = steelToll(r)
        const kept = stomp ? base + (STOMP_KEEP - base) * fresh : base
        // #8764 — THE BUFFER: the bite refuses its own loss. The curve above
        // prices the share the steel keeps; the BUFFER's one factor refuses
        // half of whatever loss is left (the factor is the share that SURVIVES
        // — the Linker's shape spoken at the steel). Refusal only, never a
        // gift: the share stays < 1 on every steel, exit never exceeds entry,
        // the curve's literals and the `sq` wire never move, and the factor-1
        // path hands the curve back BIT-FOR-BIT — the six other personas'
        // bites, every pinned attract line and every frozen stream read the
        // share they always did. The event is the verb's own tell; the sim
        // adds no state for it.
        const biteF = biteKeepOf(s.rig)
        const bite = biteF === 1 ? kept : 1 - (1 - kept) * biteF
        if (biteF < 1) ev(s, 'bite:refuse')
        s.grind = {
            ri, t: c.t, travel,
            // the toll: 0.92 was the inline literal since rails first paid (slice
            // 3 era); the stomp refuses most of it, fresh legs most of all. Both
            // shares < 1 — grants nothing.
            vt: Math.max(2.2, Math.abs(along) * bite),
            bal: 0, drift: (rnd(s) - 0.5) * 0.5 * steelWobble(r),   // #3941 slice 217 — the steel seeds the fight (STEEL_WOBBLE; rail neutral = byte-exact)
            // #8801 — THE DIRECTION AT THE BITE NAMES THE SLIDE (slice 36's own
            // idiom: direction steers authorship, not physics — the air grabs
            // read the same pad at the reach). Bare stays Boardslide byte-exact
            // (the frozen default; the pinned attract lines and streams stand).
            // ←/→/↑ rotate the deck perpendicular at the contact and name their
            // pose: Tailslide / Noseslide / Bluntslide. The ang < 18 band is
            // frozen — parallel steel keeps its own word (50-50).
            // #8901 — THE COPING'S DIRECTIONAL VERBS (wave 2 on this fork): the
            // lip reads the board's angle AND the pad at the bite. The parallel
            // band keeps precedence on every steel; on a RAIL the angled band
            // keeps #8801's slide vocabulary byte-identical; on COPING the
            // angled band grows the bowl's own verbs — UP presents the deck
            // toward the quarter with the trucks riding the lip (Smith),
            // LEFT/RIGHT swing one truck onto the lip and angle the deck over
            // the edge (Crooked). Bare-at-angle stays Boardslide on both steels
            // (the band default never moved). One fork, no new state: the verbs
            // are names on the existing latch (#8801's own precedent) and the
            // physics never reads them — every drive latches byte-identical.
            name: ang < 18 ? '50-50' : r.kind === 'coping' ? (input.up ? 'Smith' : input.left || input.right ? 'Crooked' : 'Boardslide') : (input.up ? 'Bluntslide' : input.left ? 'Tailslide' : input.right ? 'Noseslide' : 'Boardslide'),
            trickle: 0,
            side: lat > 0 ? -1 : 1,   // exactly-on-line latches read +1 (deterministic default)
            ...(stomp ? { stomp: 1, sq: Math.round(fresh * 100) } : {}),
        }
        s.air = false; s.vy = 0
        s.y = p.y
        s.tell = 0   // #3941 slice 149 — a fresh latch starts its meter silent
        s.balOut = 0   // #3941 slice 218 — a fresh latch starts its hold empty: the last ride's balance is spent or burned
        // #3941 slice 25 — GRAB THE LATCH: the rail is a landing surface too.
        // land() pays a registered grab; until now tryLatch ate it — grabbing
        // on the way to a rail lost the points a bare landing would have paid.
        // #3941 slice 26 — FLIP INTO THE LATCH: the rail pays the board's
        // rotation tricks too. A flip or spin that FINISHED before the deck
        // caught the rail banks here at land()'s own completion margins (kick-
        // flip to rail, 360 to rail — the genre's rail-approach verbs), same
        // pool, same uniqueness law. The margins reuse land()'s constants so
        // "a finished trick pays the rail exactly what it pays concrete" is one
        // law, not two. The rail stays a forgiving catch: a rotation STILL
        // turning when the rail arrives neither pays nor bails — it just rides
        // the rail. Hard concrete bails a short rotation; that all-or-nothing
        // law lives in land() and is untouched here.
        if (s.airTrick) {
            const at = s.airTrick
            const padDeg = s.rig.land * RIG_LAND
            // #3941 slice 140 — the stomp FORFEITS the latch grab: a body
            // compressing onto the rail is not also presenting a hand on the
            // deck's lip (legs absorb or hands grab — slice 139's fork family).
            // Flip/spin payouts are untouched: those rotations finished before
            // the bite and the deck is free. land()'s grabs are untouched too.
            if (at.grab && !stomp) addTrick(s, at.grab, grabPts(at.grab))   // #3941 slice 41 — priced by name, like land(); the latch's own voice is the grind name below
            if (Math.abs(at.spin) > 0 && Math.abs(at.rot) >= Math.abs(at.spin) - 35 - padDeg) addTrick(s, spinName(at.spin), spinPts(at.spin))
            if (at.flip !== 0 && Math.abs(at.flipRot) >= FLIP_DEG * (at.flipTurns || 1) - FLIP_SLACK - padDeg) addTrick(s, flipName(at.flipTurns || 1, at.flipDir, at.nollie), flipPts(at.flipTurns || 1, at.nollie))
        }
        s.airTrick = null
        s.stats.grinds++
        if (r.spot === true) s.spotArmed = true   // the SPOT LINE arms on the spot's rails (#21)
        addTrick(s, s.grind.name, grindVerbPts(s.grind.name))   // #8901 — the overlay reads the lip's verbs first; every other name falls through byte-exact
        say(s, s.grind.name.toUpperCase())
        // #3941 RAIL LINE — the link pays its own headline: steel left, steel
        // caught, air between (lastRail stamps at the EXIT, land()/bail()
        // retire it, a same-rail re-latch is not a line). The paid value is
        // what addTrick returned — stance ×1.25 and spell ×2 ride it, and the
        // banner can't over-promise (read = commit, #3233).
        if (s.lastRail >= 0 && s.lastRail !== ri && s.lastRailT <= RAIL_LINE_WINDOW) {
            // #3941 TRIPLE LINE — the count advances on the PAID link: the
            // second steel pays RAIL_LINE exactly as before; every steel after
            // it pays TRIPLE_LINE (double), the line's own escalation.
            s.railLineN++
            if (s.railLineN >= 2) {
                const tlPaid = addTrick(s, 'Triple Line', TRIPLE_LINE_PTS)
                say(s, `TRIPLE LINE +${tlPaid}`)
            } else {
                const rlPaid = addTrick(s, 'Rail Line', RAIL_LINE_PTS)
                say(s, `RAIL LINE +${rlPaid}`)
            }
            ev(s, 'railline')
        } else {
            // TRIPLE LINE — a latch WITHOUT a live link restarts the count: a
            // stale window kills the old line, so the next link is a first
            // steel again and can never be mis-priced as an escalation.
            s.railLineN = 0
        }
        // #3941 slice 137 — THE RAIL SINGS ITS SPEED: report the board's real speed
        // at the latch on ONE additive byte (grants nothing — see RAIL_FAST doctrine).
        // Emitted BEFORE grind:start so the cabinet sets its juice before the clang.
        ev(s, `railflow:${s.speed.toFixed(2)}`)
        // #3941 slice 142 — THE STEEL RIDES THE BYTE: every latch names the steel it
        // bit, once, between railflow and grind:start (railflow opens the latch and
        // clears the previous grind's tells; the cabinet shifts its clang by STEEL_RING
        // before the ring fires). Identity, not economy — the toll itself was already
        // spent on vt above; the byte lets the cabinet and the harness read = commit.
        ev(s, 'steel:' + steelOf(r))
        // #8096 (squad slice 2/4, lane mini) — THE BAR FEEDS THE METER: the bar is
        // the park's first steel with a verb of its own. Every bar bite deposits one
        // EXTRA charge on top of the latch's own commit (slice 4's addTrick deposit),
        // so a bar line fills the SPECIAL meter twice as fast as any other steel —
        // the reason to seek the next one. The one grind-derived deposit in the
        // house: slice 4's law stands as written (the trickle and the letters/gems
        // still never touch the meter), amended at this one site only. Economy at
        // the bite, no s.speed written, no new persistent state (charge is the
        // meter's own field), and the cap-crossing says READY once like every other
        // deposit. Bars ride the rail's steel byte (steelOf's else arm) — the toll,
        // ring, wobble and pop tables are untouched, so every pin cut before this
        // slice stands byte-exact on the shipped steel.
        if (r.kind === 'bar' && s.charge < SPECIAL_MAX) {
            s.charge = Math.min(SPECIAL_MAX, s.charge + 1)
            if (s.charge >= SPECIAL_MAX) ev(s, 'special:ready')
        }
        if (stomp) ev(s, 'stomp:' + Math.round(fresh * 100))   // #3941 slice 140 — ONE additive byte, only on a hit; the planner never sends ↓, so attract bytes are untouched. #3941 slice 141 — the byte now CARRIES the refused share (0..100): the clang the cabinet rings is the economy the rail actually took (precedent: rungflow rides its m/s)
        ev(s, 'grind:start')
        return
    }
}

// #8842 — THE TRANSFER's target search. The rider is on a LIVE grind (rail A);
// find the steel to re-latch onto: the rail B (≠ A) whose closest point sits
// inside the transfer window, AHEAD of the rider in the direction of travel.
// Returns the re-latch spec { ri, t, travel, side } or null — null is the miss
// that bails (#3233 read = commit). Pure: reads the rail geometry and the
// grind's own state, seeds nothing and writes nothing (the grind branch spends
// the spec). The landing rides the closest point, nudged just inside the tip in
// the travel direction so a board never re-latches ON an end and pops at once —
// the park's authored chains are start-to-start (B.t = 0), so that nudge is the
// whole difference between a link and a tip-out.
function findTransfer(s) {
    const g = s.grind
    const rA = RAILS[g.ri]
    const LA = railLen(rA)
    // the rider's velocity direction: along the current rail, in the travel sign
    const vx = (rA.bx - rA.ax) / LA * g.travel
    const vz = (rA.bz - rA.az) / LA * g.travel
    let best = null
    for (let ri = 0; ri < RAILS.length; ri++) {
        if (ri === g.ri) continue                              // never the rail you're on
        const c = railClosest(RAILS[ri], s.x, s.z)
        if (c.d > TRANSFER_REACH) continue                      // out of the window
        const p = railAt(RAILS[ri], c.t)
        if ((p.x - s.x) * vx + (p.z - s.z) * vz <= 0) continue  // ahead only — never behind
        if (!best || c.d < best.d) best = { ri, t: c.t, d: c.d }
    }
    if (!best) return null
    const rB = RAILS[best.ri]
    const LB = railLen(rB)
    // travel on B: the rider's velocity projected onto B's own direction
    const along = vx * (rB.bx - rB.ax) / LB + vz * (rB.bz - rB.az) / LB
    const travel = Math.sign(along) || 1
    // land just inside the tip in the travel direction (never re-latch ON an end)
    const t = travel > 0 ? Math.max(best.t, 0.02) : Math.min(best.t, 0.98)
    // side: a collinear re-latch reads the on-line default (+1) — the exact
    // share tryLatch's own on-the-line latch reads. The park's transfer chains
    // are collinear (the rider never reaches the next steel from the side), so
    // the slice-91 sign law has no lateral offset to sign at a transfer.
    return { ri: best.ri, t, travel }
}

// #10530 (squad slice — lane mini) — what the APPROACHED end offers, the
// read-ahead behind "the exits read BEFORE the rail ends: the gap to the next
// ledge, the drop to the flat, the rail onward". Classified from the rail
// table and the park's own floor predicate alone:
//   'rail' — the next steel sits inside the transfer window of the tip,
//            AHEAD in the travel direction (the line continues — the rider
//            leaves the end toward it and ↓ re-latches the steel);
//   'gap'  — the ground a probe past the tip is void (the end drops the rider
//            into the gap — ollie or manual out decides the landing);
//   'drop' — solid ground beyond (the end pop lands on the flat or the ledge).
// Pure: reads geometry, seeds nothing, writes nothing — the grind branch
// spends the word. The same reach the transfer asks with (TRANSFER_REACH), so
// the read never promises a link the ↓ law would refuse.
function exitKindOf(s, r, travel) {
    const L = railLen(r)
    const dx = ((r.bx - r.ax) / L) * travel, dz = ((r.bz - r.az) / L) * travel
    const p = railAt(r, travel > 0 ? 1 : 0)
    for (let ri = 0; ri < RAILS.length; ri++) {
        if (ri === s.grind.ri) continue                              // never the rail you're on
        const c = railClosest(RAILS[ri], p.x, p.z)
        if (c.d > TRANSFER_REACH) continue                          // out of the window
        const q = railAt(RAILS[ri], c.t)
        if ((q.x - p.x) * dx + (q.z - p.z) * dz <= 0) continue      // ahead only — never behind
        return 'rail'
    }
    return overVoid(p.x + dx * EXIT_READ_PROBE, p.z + dz * EXIT_READ_PROBE) ? 'gap' : 'drop'
}

// #10530 (squad slice — lane mini) visual leg: THE AIM of the read — where
// the tip marker points. Pure, the same walk as exitKindOf (same reach, the
// same ahead-only law, never the rail you're on): 'rail' aims at the closest
// point of the steel the read promised — the line continues, drawn; 'gap'
// aims the probe past the tip at tip height (the void reads straight ahead);
// 'drop' aims the probe grounded on the ground beyond (the flat the end
// offers). The read never promises a link the ↓ law would refuse: a 'rail'
// word with no steel ahead (geometry moved under a stale field — defence,
// not play) falls through to the probe point, never a phantom. Reads =
// commit: the kind comes from the committed field, the aim from this law.
export function exitAimOf(s, r, travel) {
    const kind = s.grind && s.grind.exitRead
    if (!kind) return null
    const L = railLen(r)
    const dx = ((r.bx - r.ax) / L) * travel, dz = ((r.bz - r.az) / L) * travel
    const p = railAt(r, travel > 0 ? 1 : 0)
    if (kind === 'rail') {
        for (let ri = 0; ri < RAILS.length; ri++) {
            if (ri === s.grind.ri) continue                              // never the rail you're on
            const c = railClosest(RAILS[ri], p.x, p.z)
            if (c.d > TRANSFER_REACH) continue                          // out of the window
            const q = railAt(RAILS[ri], c.t)
            if ((q.x - p.x) * dx + (q.z - p.z) * dz <= 0) continue      // ahead only — never behind
            return { x: q.x, y: q.y, z: q.z }
        }
    }
    const gx = p.x + dx * EXIT_READ_PROBE, gz = p.z + dz * EXIT_READ_PROBE
    return { x: gx, y: kind === 'drop' ? groundHeightAt(gx, gz) : p.y, z: gz }
}

// #10530 (squad slice — lane mini) item 4 — THE LINE IS A LINE: the chain
// beyond the first link. "A rail that leads to the next rail — the line
// continues... The rail network is a line, not a list of isolated sticks."
// exitAimOf draws one link; this walks the REST of the network reachable
// from here — the steel after the next steel, up to LINE_AHEAD_MAX hops —
// so the line reads as a line. Every hop rides the SAME laws the read and
// the ↓ transfer ask with (TRANSFER_REACH, ahead-only, never a visited
// rail): the chain never promises a link the law would refuse, and it stops
// where the line honestly stops — a dead end ends the chain, never a
// phantom. Direction on each next rail is the transfer's own projection
// (findTransfer's law): the rider's velocity along the rail they're on,
// projected onto the next rail's direction. Pure: reads geometry, seeds
// nothing, writes nothing — the committed read is the only input.
// Each hop returns { tip, aim }: the tip the marker floats past (the steel
// the rider leaves, in its travel direction) and the aim (the steel it
// reaches). Hop 0's aim is the first link — the exit marker's own aim — so
// the chain's markers ride hops 1..LINE_AHEAD_MAX.
export function lineAheadOf(s, r, travel) {
    const out = []
    const kind = s.grind && s.grind.exitRead
    if (kind !== 'rail') return out
    const seen = new Set([s.grind.ri])
    // the rider's velocity direction: along the current rail, in the travel sign
    let vx = (r.bx - r.ax) / railLen(r) * travel
    let vz = (r.bz - r.az) / railLen(r) * travel
    let cur = r, curTravel = travel
    for (let hop = 0; hop <= LINE_AHEAD_MAX; hop++) {
        const L = railLen(cur)
        const dx = ((cur.bx - cur.ax) / L) * curTravel, dz = ((cur.bz - cur.az) / L) * curTravel
        const tip = railAt(cur, curTravel > 0 ? 1 : 0)
        // the next steel: closest inside the transfer window, ahead only, never visited
        let best = null
        for (let ri = 0; ri < RAILS.length; ri++) {
            if (seen.has(ri)) continue
            const c = railClosest(RAILS[ri], tip.x, tip.z)
            if (c.d > TRANSFER_REACH) continue
            const q = railAt(RAILS[ri], c.t)
            if ((q.x - tip.x) * dx + (q.z - tip.z) * dz <= 0) continue
            if (!best || c.d < best.d) best = { ri, q }
        }
        if (!best) break
        seen.add(best.ri)
        // hop 0's aim is the exit marker's own — the chain's markers are the rest
        if (hop > 0) out.push({ tip: { x: tip.x, y: tip.y, z: tip.z }, aim: { x: best.q.x, y: best.q.y, z: best.q.z } })
        // the next leg: direction on the next rail is the transfer's own projection
        const rB = RAILS[best.ri]
        const LB = railLen(rB)
        const along = vx * (rB.bx - rB.ax) / LB + vz * (rB.bz - rB.az) / LB
        curTravel = Math.sign(along) || 1
        vx = (rB.bx - rB.ax) / LB * curTravel
        vz = (rB.bz - rB.az) / LB * curTravel
        cur = rB
        if (out.length >= LINE_AHEAD_MAX) break
    }
    return out
}

/** One 60 Hz tick. input = {left,right,up,down,a,b} booleans. */
export function step(s, input, dt = 1 / 60) {
    s.tick++
    if (s.msgT > 0) s.msgT -= dt
    if (s.bankFlashT > 0) s.bankFlashT -= dt
    if (s.cutFlashT > 0) s.cutFlashT -= dt
    if (s.dareFlashT > 0) s.dareFlashT -= dt   // #3941 slice 151 — the green flash self-clears like its two elders
    if (s.grindCd > 0) s.grindCd -= dt
    if (s.lastRail >= 0) s.lastRailT += dt   // RAIL LINE — the window counts off the exit stamp; land()/bail() retire it
    if (s.camShake > 0) s.camShake = Math.max(0, s.camShake - dt * 2.2)
    // the spell burns with the world — it keeps counting through tumbles
    // (signature 5: the clock never refunds), and its expiry has a voice
    if (s.specialT > 0) {
        s.specialT -= dt
        if (s.specialT <= 0) { s.specialT = 0; ev(s, 'special:end') }
    }
    const a = !!input.a, b = !!input.b
    const aEdge = a && !s.aPrev
    const bEdge = b && !s.bPrev
    // #3941 slice 141 — THE COMPRESS CLOCK: one additive root field, one site. ↓
    // held accrues held-time every step (ground or air — legs fold wherever they
    // are held), release resets it. tryLatch spends it at the bite; nothing else
    // reads it, and stateOf never exposes it raw — the wire carries only the
    // earned share (`grindSq`), read = commit. Invisible to hashState pins that
    // predate it? No — hashState hashes stateOf, which stays curated; this root
    // field rides JSON save/restore like aPrev/bPrev already do.
    s.cAge = input.down ? (s.cAge || 0) + dt : 0

    if (s.phase === 'menu' || s.phase === 'over') { s.aPrev = a; s.bPrev = b; s.dPrev = !!input.down; return s }

    if (s.mode === 'run') {
        s.timeLeft -= dt
        if (s.timeLeft <= 0) {
            s.timeLeft = 0; s.done = true; s.phase = 'over'
            say(s, 'TIME! FINAL SCORE ' + s.score, 4)
            ev(s, 'timeup')
            return s
        }
    } else { s.timeLeft = Math.max(0, s.timeLeft - dt) }

    if (s.phase === 'tumble') {
        s.bailT -= dt
        if (s.bailT <= 0) {
            s.phase = 'play'
            // #12689 — STAND UP BESIDE THE WALL, NOT IN IT: the stand-up spot is
            // where the crash left you, and when that is a wall body — the field
            // at or above the line and the wall IS the ground here, the same
            // question both wall rules ask (#9011) — the grounded law re-bails the
            // tick you stand: same place, ~1.9 s apart, keys or no keys, forever.
            // The death loop. Step out instead: walk opposite the crash-time
            // heading (the face you came in on) first, then the two flanks,
            // quarter-metre at a time, until the spot is open ground, and turn to
            // face the way out. The step-out is the rider's feet — nobody rides
            // over or through the wall (#9011 stands), and the sill's floor route
            // never enters here (peak field 0.5, under the body line — byte-exact,
            // as always). Open ground stands exactly as before: the search runs
            // only when the spot is a wall body, so every other stand-up is
            // byte-identical.
            let sx = s.x; let sz = s.z
            const wallBody = (x, z) => {
                const wf = wallFieldHeight(x, z)
                return wf >= WALL_BODY_H && groundHeightAt(x, z) === wf
            }
            if (wallBody(sx, sz)) {
                const fx = Math.cos(s.heading); const fz = Math.sin(s.heading)
                const dirs = [[-fx, -fz], [-fz, fx], [fz, -fx]]   // the way you came, then the flanks
                let out = null
                for (const [dx, dz] of dirs) {
                    for (let i = 1; i <= 12 && !out; i++) {   // 3 m at a time — the band plus its fades is 3.2 m wide
                        const nx = sx + dx * 0.25 * i; const nz = sz + dz * 0.25 * i
                        if (!wallBody(nx, nz)) out = { x: nx, z: nz, heading: Math.atan2(dz, dx) }
                    }
                    if (out) break
                }
                if (out) { sx = out.x; sz = out.z; s.heading = out.heading }
            }
            const h = groundHeightAt(sx, sz)
            s.x = sx; s.z = sz
            s.y = h; s.speed = 1.6; s.vy = 0; s.grind = null; s.stall = null; s.manual = null
            s.tell = 0   // #3941 slice 149 — standing back up clears the warning: the crash already committed its number; the next one must start silent
            s.balOut = 0   // #3941 slice 218 — standing back up clears the hold too: the crash ate the line, the balance with it
        }
        s.aPrev = a; s.bPrev = b; s.dPrev = !!input.down
        return s
    }

    // ── stalled on a coping lip (#3289) ───────────────────────────────────
    // Frozen on the rail line; trickle ticks pay, a tighter meter than a
    // grind decides the slip-out. A press pops back with a hop, chain alive.
    if (s.stall) {
        const st = s.stall
        const p = railAt(RAILS[st.ri], st.rt)
        s.x = p.x; s.z = p.z; s.y = p.y
        s.speed = 0; s.vy = 0; s.air = false
        st.t += dt
        st.trickle += dt
        if (st.trickle > 0.15) { st.trickle -= 0.15; s.chainPts += Math.round(8 * lipPay(s.y)); ev(s, `spark:${Math.round((lipPay(s.y) - 1) * 100)}`) }   // #3941 slice 145 — the stall pays the drop it froze on; the byte carries the premium the spark cost (0..100, read = commit)
        const steer = (input.right ? 1 : 0) - (input.left ? 1 : 0)
        // #3941 slice 146 — the stall sweats its own height: the drift multiplies
        // by the same lipPay the trickle above just paid (s.y set at the top of this
        // branch — one read, two spends, same tick). A deckedge freeze bites 1.9×.
        st.bal += (st.drift * lipPay(s.y) + steer * 1.6) * dt
        // #3941 slice 149 — THE STEEL TELLS YOU FIRST: the stall's own danger —
        // how close the frozen board is to slipping (its tighter threshold) ×
        // how expensive the coping it froze on. Same tick, same money as the
        // drift above; the rig leans it, the cabinet groans at it.
        s.tell = Math.round(Math.min(1, Math.abs(st.bal) / STALL_BAIL) * Math.round((lipPay(s.y) - 1) * 100))
        if (s.tell > s.darePeak) s.darePeak = s.tell   // #3941 slice 150 — the stall rides the same dare as the rail: a frozen board on expensive steel is a dared board too
        if (s.tell >= TELL_WARN) s.dareSizzle += dt   // #3941 slice 151 — the freeze simmers too: a board parked in the loud band is daring, and the dwell feeds the SAME one accumulator as the rail below
        if (s.tell >= TELL_WARN) s.dareStallDwell += dt   // #3941 slice 153 — the stall's own kitchen counter: names the dominant feed at the cash (the purse above still cooks BOTH — one accumulator, two stoves)
        if (s.tell > 0 && s.tell < TELL_WARN) s.balOut += dt   // #3941 slice 218 — the freeze holds the quiet band: the meter speaks, the line is held — the simmer's twin cooks the calm side of the same fight (gated — a dead-steady board feeds neither purse)
        if (Math.abs(st.bal) > STALL_BAIL) { bail(s, 'BAILED — slipped out the stall'); s.aPrev = a; s.bPrev = b; s.dPrev = !!input.down; return s }
        if (aEdge || st.t > STALL_MAX_T) {
            if (st.t >= STALL_COMMIT_T) {
                s.stallCnt++   // STALL & GO counts committed pops (#3941 slice 7)
                const paid = addTrick(s, 'Stall', TRICK_PTS.Stall + Math.round(st.t * 80))
                say(s, `STALL +${paid}`)
            }
            s.stall = null
            s.tell = 0   // #3941 slice 149 — a clean pop leaves the steel before it warns twice: the tell dies with the latch
            payBalanceOut(s)   // #3941 slice 218 — the clean pop rings the bonus door: the line lived, the rider balanced, the exit was clean
            s.grindCd = 0.3
            s.air = true; s.vy = 2.8; s.speed = 1.2
            lift(s)   // amplitude base + spend a full meter (#3941)
            s.airTrick = { t: 0, grab: null, flip: 0, flipRot: 0, rot: 0, spin: 0, hold: false }
            s.chainClean = 0
            ev(s, 'ollie')
        }
        s.aPrev = a; s.bPrev = b; s.dPrev = !!input.down
        return s
    }

    // ── grinding ──────────────────────────────────────────────────────────
    if (s.grind) {
        const r = RAILS[s.grind.ri]
        const L = railLen(r)
        s.grind.vt = Math.max(1.6, s.grind.vt + (-((r.by - r.ay) / L)) * G * 0.55 * dt)
        s.grind.t += (s.grind.vt * dt / L) * s.grind.travel
        s.grind.trickle += dt
        // rail grab (#3289): hold B — reach down, double trickle, steadier meter
        if (bEdge && !s.grind.grab) {
            s.grind.grab = s.grind.travel > 0 ? 'Feeble' : 'Crooked'
            s.grind.grabT = 0
            ev(s, 'grab')
        }
        if (s.grind.grab) s.grind.grabT += dt
        if (!b && s.grind.grab) commitGrindGrab(s)
        if (s.grind.trickle > 0.15) { s.grind.trickle -= 0.15; s.chainPts += Math.round((s.grind.grab ? 12 : 6) * lipPay(s.y)); ev(s, `spark:${Math.round((lipPay(s.y) - 1) * 100)}`) }   // #3941 slice 145 — the spark pays the drop it flies from (s.y is the board's height on the rail line); the byte carries the premium (0..100) the cabinet rings it with
        // balance: seeded drift + counter-steer; the grab damps the drift.
        // #3941 slice 146 — HIGH LIPS BITE BACK: the drift carries the SAME
        // lipPay at the SAME tick the spark above pays — the meter reads the
        // ground the money reads. s.y here is the rail height of the previous tick
        // (set at the bottom of this branch), exactly what the spark line spent.
        const steer = (input.right ? 1 : 0) - (input.left ? 1 : 0)
        s.grind.bal += ((s.grind.grab ? s.grind.drift * 0.55 : s.grind.drift) * lipPay(s.y) + steer * 1.5) * dt
        // #3941 slice 149 — THE STEEL TELLS YOU FIRST: the grind's own danger
        // — how close the meter is to washing (|bal| against the 1 that bails)
        // × how expensive the lip under it. One read after the drift above, the
        // same s.y the spark line and the drift already spent this tick.
        s.tell = Math.round(Math.min(1, Math.abs(s.grind.bal)) * Math.round((lipPay(s.y) - 1) * 100))
        if (s.tell > s.darePeak) s.darePeak = s.tell   // #3941 slice 150 — the ride carries its hottest meter: the dare you RAN is the dare that pays
        if (s.tell >= TELL_WARN) s.dareSizzle += dt   // #3941 slice 151 — the dwell simmers: every tick the tell stands loud, the dare cooks one step hotter (gated — quiet steel adds nothing)
        if (s.tell >= TELL_WARN) s.dareRailDwell += dt   // #3941 slice 153 — the rail's own kitchen counter: same naming rule, same shared purse (the price reads the ONE accumulator, never these)
        if (s.tell > 0 && s.tell < TELL_WARN) s.balOut += dt   // #3941 slice 218 — the dwell simmers quiet: every tick the tell stands alive but held, the balance-out cooks one step hotter (gated — the loud band is the simmer's alone)
        if (Math.abs(s.grind.bal) > 1) { bail(s, 'BAILED — washed out the grind'); s.aPrev = a; s.bPrev = b; s.dPrev = !!input.down; return s }
        // ── THE TRANSFER (#8842): rail to rail, the combo alive ──────────────
        // ↓ is the transfer verb on a live grind — the same latch input the
        // auto-latch reads, one verb and no new button. The PRESS (edge) asks for
        // the next steel: a second rail inside the transfer window re-latches the
        // grind onto it — a deliberate ask, never an auto-catch (the auto-latch
        // stays forgiving). The combo carries: chain, chainPts, chainClean,
        // lastRail, railLine and the dare all untouched — a transfer is rail→rail
        // with NO air, so it is not a RAIL LINE link (that law pays steel-left →
        // steel-caught with air between, stamped at the exit). The Transfer word
        // banks at land()'s own completion margins like every commit. A ↓ that
        // MISSES the window bails: the risk is the reward's twin (#3233).
        if (input.down && !s.dPrev) {
            const tr = findTransfer(s)
            if (tr) {
                commitGrindGrab(s)   // a held grab ends with the steel it grabbed
                const rB = RAILS[tr.ri]
                s.grind = {
                    ri: tr.ri, t: tr.t, travel: tr.travel,
                    vt: Math.max(1.6, s.grind.vt),   // the speed carries across the link
                    bal: 0, drift: (rnd(s) - 0.5) * 0.5 * steelWobble(rB),   // a fresh meter; the new steel seeds the fight
                    name: '50-50',   // a collinear re-latch reads as the ride it is
                    trickle: 0,
                    side: 1,   // the on-line default — a collinear re-latch (findTransfer)
                }
                const pB = railAt(rB, s.grind.t)
                s.x = pB.x; s.z = pB.z; s.y = pB.y + 0.02
                s.speed = s.grind.vt
                s.heading = Math.atan2((rB.bz - rB.az) * tr.travel, (rB.bx - rB.ax) * tr.travel)
                s.tell = 0   // the fresh steel starts its meter silent (#3289's discipline)
                const paid = addTrick(s, 'Transfer', TRICK_PTS.Transfer)
                say(s, `TRANSFER +${paid}`)
                ev(s, 'transfer')
                s.aPrev = a; s.bPrev = b; s.dPrev = !!input.down
                return s
            }
            bail(s, 'BAILED — reached for empty air')
            s.aPrev = a; s.bPrev = b; s.dPrev = !!input.down
            return s
        }
        const p = railAt(r, s.grind.t)
        s.x = p.x; s.z = p.z; s.y = p.y + 0.02
        s.speed = s.grind.vt
        const rx = (r.bx - r.ax) / L, rz = (r.bz - r.az) / L
        s.heading = Math.atan2(rz * s.grind.travel, rx * s.grind.travel)
        if (aEdge && input.down) {
            // #10530 (squad slice — lane mini): MANUAL OUT — the grind's own
            // change verb, the bill's "manual out" and its "drop to the flat"
            // exit in one ask. A while ↓ is held leaves the steel nose-down:
            // no ollie hop, the board steps off the rail onto its flat and the
            // manual catches it — the combo carries the word (addTrick, the
            // Transfer's own continuation path). Pure A keeps its ollie, the ↓
            // transfer law and the bail stay byte-exact (#3233's risk twin and
            // #8842's link are untouched): this is a new exit ON TOP, read =
            // commit like every other exit. The manual's honest tax rides the
            // same toll the grounded entry pays (#8220).
            commitGrindGrab(s)
            s.lastRail = s.grind.ri; s.lastRailT = 0   // RAIL LINE — the exit stamps the steel the line left
            const vtOut = s.grind.vt
            const pOut = railAt(r, s.grind.t)
            s.grind = null
            s.tell = 0   // leaving the steel retires the warning — every exit's own discipline
            payBalanceOut(s)   // the hold is banked on the exit tick, same door the ollie rings
            s.grindCd = 0.3
            s.x = pOut.x; s.z = pOut.z
            s.y = groundHeightAt(pOut.x, pOut.z)   // the board steps off the rail onto its flat
            s.vy = 0   // grounded now — no hop, no fall left to integrate
            s.speed = vtOut * (1 - (1 - MANUAL_TAX) * manualKeepOf(s.rig))   // the grind's speed carries; the manual's tax is the same toll the grounded entry pays
            s.manual = { t: 0.001 }   // the bare entry the grounded law uses — the manual block fills the rest
            const paidOut = addTrick(s, 'Manual', TRICK_PTS.Manual)   // the combo's continuation — the chain carries the word
            say(s, `MANUAL OUT +${paidOut}`)
            ev(s, 'manual:start')
            s.chainClean = 0
        } else if (aEdge) {   // ollie out of the grind — keeps the chain alive
            commitGrindGrab(s)
            s.lastRail = s.grind.ri; s.lastRailT = 0   // RAIL LINE — the exit stamps the steel the line left
            s.grind = null
            s.tell = 0   // #3941 slice 149 — leaving the steel clean retires the warning: an air bail after this says tell:0, honest — no live meter was speaking
            payBalanceOut(s)   // #3941 slice 218 — the ollie rings the bonus door the same tick the steel ends: the hold is banked before the air begins
            s.grindCd = 0.3
            s.air = true; s.vy = (OLLIE_VY * 0.9 + s.rig.pop * RIG_POP) * steelPop(r)   // #3941 slice 217 — the chosen hop rides the steel: the lip throws, concrete eats (STEEL_POP; rail neutral = byte-exact)
            lift(s)   // amplitude base + spend a full meter (#3941)
            s.airTrick = { t: 0, grab: null, flip: 0, flipRot: 0, spin: 0, spinDir: 0, rot: 0 }
            s.chainClean = 0
            ev(s, 'ollie')
        } else if (s.grind.t <= 0 || s.grind.t >= 1) {
            commitGrindGrab(s)
            s.lastRail = s.grind.ri; s.lastRailT = 0   // RAIL LINE — the end pop stamps the steel too; the link is the air between, not the ride
            s.grind = null
            s.tell = 0   // #3941 slice 149 — the rail ended; the warning ends with it (#3289's own exit discipline)
            payBalanceOut(s)   // #3941 slice 218 — the end pop rings the bonus door too: riding off the steel clean is the cleanest exit of all
            s.grindCd = 0.4
            s.air = true; s.vy = 1.2
            lift(s)   // amplitude base + spend a full meter (#3941)
            s.airTrick = null
            ev(s, 'grind:end')
        }
        // #10530 (squad slice — lane mini): BLUNT PIVOT — the grind's second
        // change verb, the bill's "a blunt pivot" mid-grind (its sibling is the
        // manual out above). One ↑ on a live grind turns the deck across the
        // steel into the blunt presentation: the name flips (the pose key
        // flips with it — the wind machinery loads the body over the new
        // contact), the combo carries the word (addTrick Bluntslide, the
        // Transfer's own continuation path), and the art sweeps the deck's turn across
        // the rail instead of snapping it (pivotSweep). The stake is the meter:
        // the turn unsettles bal by one drift-second, AWAY from center —
        // correct it (steer) or wash (|bal|>1 bails, the law untouched). One
        // pivot per ride — the NAME GUARD is the one-shot: after the turn the
        // grind IS Bluntslide and never re-pays (a born-Bluntslide bite
        // included); a transfer's fresh latch is a new ride. Exits win the
        // same tick (the chain above nulled the grind first). Read = commit
        // like every verb.
        if (s.grind && input.up && s.grind.name !== 'Bluntslide') {
            commitGrindGrab(s)   // a held grab ends — the turning deck drops the hand
            s.grind.name = 'Bluntslide'
            s.grind.pivotSweep = 0   // the art sweeps the deck across the steel (0 → 1 over PIVOT_RAMP_T)
            s.grind.bal += (s.grind.bal >= 0 ? 1 : -1) * PIVOT_KICK   // the stake: the turn unsettles the meter, away from center
            const paid = addTrick(s, 'Bluntslide', TRICK_PTS.Bluntslide)   // the combo's continuation — the chain carries the word
            say(s, `BLUNT PIVOT +${paid}`)
            ev(s, 'bluntpivot')
        }
        if (s.grind && s.grind.pivotSweep !== undefined && s.grind.pivotSweep < 1) {
            s.grind.pivotSweep = Math.min(1, s.grind.pivotSweep + dt / PIVOT_RAMP_T)   // the sweep advances with the world's clock
        }
        // #10530 (squad slice — lane mini): THE END READS BEFORE IT ARRIVES —
        // bill item 3's read-ahead: "the exits read BEFORE the rail ends: the
        // gap to the next ledge, the drop to the flat, the rail onward. The
        // rider chooses; the camera shows the choice." Once per ride, the tick
        // the approached end enters the window, the end names what lies beyond
        // it: the callout speaks (EXIT_READ_SAY), the event rings (the cabinet
        // voices it per kind), and the field rides the grind for the legs and
        // the art to read. The exits above own the same tick — a grind that
        // died this tick never reads (s.grind is null): the read speaks only
        // of a live end. A transfer's fresh latch is a new ride — the field is
        // born undefined again and the new end reads in its own time. Read =
        // commit like every voice here; the field is JSON-safe on the grind,
        // presentation-additive like pivotSweep (stateOf's wire is untouched).
        if (s.grind && s.grind.exitRead === undefined) {
            const dEnd = (s.grind.travel > 0 ? 1 - s.grind.t : s.grind.t) * L
            if (dEnd <= EXIT_READ_AHEAD) {
                const kind = exitKindOf(s, r, s.grind.travel)
                s.grind.exitRead = kind
                say(s, EXIT_READ_SAY[kind])
                ev(s, `exitread:${kind}`)
            }
        }
        s.aPrev = a; s.bPrev = b; s.dPrev = !!input.down
        return s
    }

    // ── airborne ──────────────────────────────────────────────────────────
    if (s.air) {
        const at = s.airTrick
        if (at) {
            at.t += dt
            if (at.grab && !a) { at.grabOut = (at.grabOut || 0) + dt }
            if (!at.grab && aEdge && at.t > 0.05) {
                // #3941 slice 36 — NAMED GRABS: the classics let you CHOOSE the
                // grab with a direction modifier at the reach (THPS, 1999). The
                // pose library (slice 10) already drew all four silhouettes;
                // until now the name was trick-counter roulette — the rider saw
                // a pose they never asked for. Directions steer authorship, not
                // physics: UP arches the back (Method), LEFT reaches the nose,
                // RIGHT tucks the knee (Melon), a plain A stays Indy, the genre
                // default. Slice 36 froze the economy flat ("the name is yours,
                // not a price"); slice 41 made the authored name the price — the
                // ladder lives in GRAB_PTS and pays at land()/latch. Names are
                // grips, not travel: switch stance never flips them.
                at.grab = input.up ? 'Method' : input.left ? 'Nosegrab' : input.right ? 'Melon' : 'Indy'
                say(s, `${at.grab.toUpperCase()} GRAB`)
                ev(s, 'grab')
            }
            if (bEdge && at.flip === 0) {
                at.flip = 1; at.flipDir = s.speed > 5 ? 1 : -1
                at.flipTurns = 1; at.flipHold = true
                // #3941 slice 120 — the nollie stamp: the crouch HELD at the
                // commit edge asks for the off-nose flick. Read = commit: the
                // modifier lives or dies with the press, like the slice-36 grab
                // name and the slice-37 hold. Rides airTrick exactly like the
                // slice-35 plant — RUN_V, packIn and the replay wire frozen;
                // old input logs never held down mid-flip, byte pins stand.
                at.nollie = input.down ? 1 : 0
                ev(s, 'flip')
            }
            if (at.flip !== 0) {
                // THE CATCH (#3941 slice 43): the rotation COMPLETES — it runs to
                // 360° × flipTurns and stops flat under the rider mid-air, so the
                // board never over-rotates past the trick it gets paid for. The
                // hold idiom (slice 37 hold-to-spin, slice 38 manual ladder) asks
                // again at the catch: B held CONTINUOUSLY from the kick extends the
                // flip exactly once — cap ×2, the Double Flip — and releasing
                // before the catch freezes the target at one turn (re-pressing
                // after a release stays dead, slice 38's kill law).
                if (!b) at.flipHold = false
                const cap = FLIP_DEG * (at.flipTurns || 1)
                const stepDeg = 1020 * dt
                if (Math.abs(at.flipRot) + stepDeg >= cap) {
                    at.flipRot = cap * at.flipDir   // clamp ON the boundary — flat
                    if (at.flipHold && (at.flipTurns || 1) < FLIP_MAX_TURNS) {
                        at.flipTurns = (at.flipTurns || 1) + 1
                        say(s, `${FLIP_DEG * at.flipTurns}!`)
                        ev(s, 'flip:extend')
                    }
                } else at.flipRot += stepDeg * at.flipDir
            }
            // HOLD-TO-SPIN (#3941 slice 37): steer held CONTINUOUSLY toward the
            // committed spin keeps asking — at each half-turn boundary the target
            // extends another 180 and the HUD speaks the new number. Releasing
            // (or flipping) steer kills the hold for this air and freezes the
            // target; the air then behaves exactly like the old commit did.
            // The bots never see this verb: their airborne steer points at the
            // next waypoint, and a half-turn of heading sweep reverses that
            // error against the spin — hold dies before the boundary tick.
            if (at.hold && at.spin !== 0) {
                const sd = (input.right ? 1 : 0) - (input.left ? 1 : 0)
                if (sd !== Math.sign(at.spin)) at.hold = false
                else if (Math.abs(at.rot) >= Math.abs(at.spin)) {
                    at.spin += 180 * Math.sign(at.spin)
                    say(s, `${Math.abs(at.spin)}!`)
                    ev(s, 'spin:extend')
                }
            }
            const spinTarget = at.spin
            if (spinTarget !== 0 && Math.abs(at.rot) < Math.abs(spinTarget)) {
                at.rot += dt * 340 * Math.sign(spinTarget)
                s.heading += dt * 340 * Math.sign(spinTarget) * Math.PI / 180
            }
        }
        s.x += Math.cos(s.heading) * s.speed * dt
        s.z += Math.sin(s.heading) * s.speed * dt
        s.vy -= G * dt
        s.y += s.vy * dt
        if (s.y > s.airTop) s.airTop = s.y   // amplitude peak (#3941)
        s.x = Math.max(-BOUND, Math.min(xHiOf(s.stage), s.x))
        s.z = Math.max(-BOUND, Math.min(BOUND, s.z))
        // gap sensing (the trench runs along +z)
        if (s.z > GAP.z0 && s.z < GAP.z1 && s.x > GAP.x0 && s.x < GAP.x1) {
            s.gapArmed = true
            if (overVoid(s.x, s.z)) s.overHole = true
        }
        collectPretty(s)   // gems and the secret spot read in the air too
        tryLatch(s, input)   // #3941 slice 140 — the latch reads the held ↓ for the stomp (input is the step's own pad). #8801 — the whole pad rides now: the bite's direction names the slide (slice 36's authorship idiom)
        if (!s.grind && s.y <= groundHeightAt(s.x, s.z)) { s.airVXZ = s.speed; land(s) }
        s.aPrev = a; s.bPrev = b; s.dPrev = !!input.down
        return s
    }

    // ── grounded ──────────────────────────────────────────────────────────
    // coping stall entry (#3289): crouch (↓) + A at a coping lip locks the
    // board tail-in. Away from a lip ↓+A is just an ollie — no dead combo.
    if (aEdge && input.down && s.grindCd <= 0) {
        const lip = lipNear(s)
        if (lip) {
            const lp = railAt(RAILS[lip.ri], lip.rt)
            // #3941 slice 91 — the coping's side in the rider frame, same sign
            // law as the grind latch (computed before the position snaps onto
            // the lip, so the arrival geometry is what it reads).
            const ox = s.x - lp.x, oz = s.z - lp.z
            const lat = -ox * Math.sin(s.heading) + oz * Math.cos(s.heading)
            s.stall = { ri: lip.ri, rt: lip.rt, t: 0, bal: 0, drift: (rnd(s) - 0.5) * 0.9, trickle: 0, side: lat > 0 ? -1 : 1 }
            s.tell = 0   // #3941 slice 149 — a fresh freeze starts its meter silent
            s.balOut = 0   // #3941 slice 218 — a fresh freeze starts its hold empty: the last ride's balance is spent or burned
            s.x = lp.x; s.z = lp.z; s.y = lp.y   // lock onto the coping immediately
            s.speed = 0; s.vy = 0
            s.chainClean = 0
            say(s, 'STALL')
            ev(s, 'stall')
            s.aPrev = a; s.bPrev = b; s.dPrev = !!input.down
            return s
        }
    }

    // manual management first
    if (s.manual) {
        if (!a || s.manual.t > 5) {
            // pay COMPLETED half-turns (#3941 slice 38) — the trick is named by
            // what the board actually turned, not by what was asked for.
            const n = manualHalfTurns(s.manual.rot || 0)
            addTrick(s, manualSpinName(n), manualSpinPts(n) + Math.round(s.manual.t * 70))
            // #3941 slice 135 — RUNG PAYS IN SPEED: a completed rung kicks the
            // board forward on the catch (see RUNG_FLOW_* for the doctrine).
            // Plain manuals (n < 2) pay nothing extra; bails never reach here.
            // #3941 slice 136 — the kick SPEAKS: `rungflow:<m/s>` rides the wire
            // ONLY when speed was actually granted — applied is the delta AFTER
            // the MAXV clamp, so a run already at the ceiling pays no bytes and
            // the cabinet can never voice a speed the board never got (the same
            // honesty the forfeit law holds for points). The value IS the gift:
            // every voice and tell reads it, so the juice scales with whatever
            // magnitude #5233 settles on without a re-cut.
            if (n >= 2) {
                const vPre = s.speed
                s.speed = Math.min(MAXV, s.speed + Math.min(RUNG_FLOW_CAP, RUNG_FLOW_BASE + RUNG_FLOW_STEP * (n - 2)))
                const applied = s.speed - vPre
                if (applied > 0) ev(s, `rungflow:${applied.toFixed(2)}`)
            }
            s.manual = null
            s.chainClean = 0
        } else {
            s.manual.t += dt
            const steer = (input.right ? 1 : 0) - (input.left ? 1 : 0)
            if (steer !== 0 && s.manual.t < 0.6) s.manual.steer = steer
            if (s.manual.steer && s.manual.t > 0.35 && !s.manual.spin) {
                s.manual.spin = true
                s.manual.dir = Math.sign(s.manual.steer)
                s.manual.target = 180 * s.manual.dir
                s.manual.rot = 0
                s.manual.hold = true
                ev(s, 'manual180')
            }
            if (s.manual.spin) {
                // slice 38: released or reversed steer kills the extension hold
                // for the rest of the manual (slice 37's air law at ground level).
                if (steer !== s.manual.dir) s.manual.hold = false
                const maxRot = Math.abs(s.manual.target)
                const stepDeg = MANUAL_SPIN_RATE * dt
                if (Math.abs(s.manual.rot) + stepDeg >= maxRot) {
                    const d = maxRot - Math.abs(s.manual.rot)
                    s.manual.rot = s.manual.target                 // clamp ON the boundary
                    s.heading += d * s.manual.dir * Math.PI / 180
                    if (s.manual.hold && Math.abs(s.manual.target) < ladderCap(s.rig)) {
                        s.manual.target += 180 * s.manual.dir      // the held steer ASKS again
                        say(s, `${Math.abs(s.manual.target)}!`)
                        ev(s, 'manual:extend')
                    }
                } else {
                    s.manual.rot += stepDeg * s.manual.dir
                    s.heading += stepDeg * s.manual.dir * Math.PI / 180
                }
            }
            ev(s, 'manual')
        }
    }
    if (s.manualT > 0) s.manualT -= dt
    let manualStarted = false
    if (aEdge && s.manualT > 0 && !s.manual && !input.down) {
        s.manual = { t: 0.001 }
        manualStarted = true
        s.chainClean = 0
        // #8220 (Jon's #8248-C answer) — the toll is the manual's honest tax,
        // and THE LINKER's manual REFUSES 65% of it: the line carries in. Every
        // other rider pays the whole 0.96 byte-exact (manualKeepOf reads 1 off
        // a rig that never heard of the key). A refusal, never a gift: the
        // multiplier stays ≤ 1, exit speed never exceeds entry.
        s.speed *= 1 - (1 - MANUAL_TAX) * manualKeepOf(s.rig)
        ev(s, 'manual:start')
        // SPOT LINE pays (#3941 slice 21): grind a spot rail → land out →
        // manual, all in one live chain. Raw money outside pay() — the gem
        // law: stance ×1.25 and spell ×2 never scale it — once per run, and
        // the results screen prints off the same flag this paid by.
        // #3941 slice 27: the payout rides the line's depth — × unique tricks
        // standing in the chain at this tick (the grind verb alone is already
        // in there, so the bare sentence is exactly ×1 = the old raw 600),
        // capped at UNIQUE_MULT_CAP. Depth only; stance/spell still exempt.
        if (s.spotArmed && s.spotOut && !s.spotDone && s.chain.length > 0) {
            s.spotDone = true
            const pts = SPOT_LINE_PTS * spotScale(s)
            s.spotPts = pts
            s.score += pts
            say(s, `SPOT LINE! GRIND → LAND → MANUAL +${pts}`, 2.8)
            ev(s, 'spot:line')
        }
    }

    const steer = (input.right ? 1 : 0) - (input.left ? 1 : 0)
    // gravity along slope
    const fx = Math.cos(s.heading), fz = Math.sin(s.heading)
    const g = groundGradAt(s.x, s.z)
    const slope = g.gx * fx + g.gz * fz
    s.lastSlope = slope
    const gm = Math.hypot(g.gx, g.gz)
    // THE LONG CROUCH (#3941 slice 139): ↓ commits the posture on the fast
    // flats. Grounded (grind and stall returned above), not mid-manual (the
    // manual block falls through to here), flat by the sim's own bound (0.18,
    // the same literal the pump/push gates spell), and above CROUCH_MIN. No
    // state, no edge flag — a pure function of this tick, like the push it
    // shares the crouch key with.
    const crouch = input.down && !s.manual && gm < 0.18 && s.speed >= CROUCH_MIN
    // #8220 (Jon's #8248-C answer) — slice 139's law spoken at the manual: the
    // committed posture refuses the losses it would otherwise pay. Crouch and
    // manual are disjoint by construction (the crouch gate reads !s.manual), so
    // the two refusals never stack; a rig without the key reads 1 and the hold
    // bleeds exactly as it always did.
    const keep = crouch ? CROUCH_KEEP : s.manual ? manualKeepOf(s.rig) : 1
    // #8220 — the line never dies: while a rig that CARRIES the sig key is
    // committed (manualKeepOf < 1 — the same junk-safe factor both loss sites
    // read), the held manual drags the line and the dress throws the wake off
    // the board's tail. Every third tick on the sim clock: a pure function of
    // the step, so the frozen-frame door and the trace never see it twice, and
    // the five flat personas never fire it — their frames stay byte-identical.
    // The event is the verb's own tell; the sim adds no state for it.
    if (s.manual && manualKeepOf(s.rig) < 1 && s.tick % 3 === 0) ev(s, 'manual:carry')
    // HILL RELIEF (#8520): the hill-grade band integrates slope gravity at
    // HILL_KEEP in BOTH directions — conserved, so the band gives back exactly
    // what it took. Steeper (transitions, walls) rides the full law, untouched.
    const slopeK = Math.abs(slope) <= HILL_SLOPE ? HILL_KEEP : 1
    s.speed -= G * slopeK * slope * dt
    // pump: crouch on a transition adds speed (THPS pumping); a rig's roll
    // multiplier (#3941 slice 20) rides that same gain — nicer wheels roll.
    // Untouched by slice 139: slope > 0.18 forces gm ≥ 0.18, so the long
    // crouch's flat gate is shut wherever the pump lives — the two verbs can
    // never meet, and no pump line needed re-grounding.
    if (b && slope > 0.18 && s.speed < MAXV) s.speed += (gm <= PUMP_HILL_SLOPE ? PUMP_GAIN : PUMP_TRANS_GAIN) * (1 + s.rig.roll * RIG_ROLL) * dt
    // push off (#3941 slice 29): flat ground only (gm < 0.18 ⇒ slope ≤ gm <
    // 0.18 ⇒ the pump gate above never fires the same tick — one crouch, one
    // verb), never mid-manual, capped at PUSH_CAP. Slice 139 adds the
    // commitment term: legs that hold the long crouch cannot also kick, so
    // inside the band CROUCH_MIN…PUSH_CAP the rider picks one.
    if (b && !s.manual && gm < 0.18 && s.speed < PUSH_CAP && !crouch) s.speed += PUSH_GAIN * (1 + s.rig.roll * RIG_ROLL) * dt
    // carve drag + rolling resistance — slice 29 carries momentum (ROLL/CARVE
    // gentler; the fast line between features is now the line's own).
    // Slice 139: committed low, BOTH losses shrink by the one factor `keep`,
    // and the trucks stop flicking — the authority term rides the same gate, so
    // the steer the rider asks for and the burn it prices are always the same
    // turn. Nothing here adds speed; the verb only ever refuses a loss.
    const turn = steer * TURN * dt * (0.55 + Math.min(1, s.speed / 6) * 0.45) * (crouch ? CROUCH_STEER : 1)
    s.heading += turn
    // #8520: the brake's speed cap rides the new ceiling — 8 saturated the
    // carve burn at the OLD cruise; the cap moves to 10 (the top of the new
    // cruise band) so the brake scales where riders actually live, and faster
    // stays controllable (the issue's "keep it skateable" clause). Measured:
    // 12 bled the pinned lines' steering too (v0 median 7.99 → 7.72); 10 keeps
    // the brake strictly stronger than the old law at every speed ≥ 8.
    s.speed -= Math.abs(turn) * Math.min(s.speed, 10) * CARVE * keep
    // FLAT COAST (#9575): the quiet board's parasitic loss scales toward zero
    // inside the cruise band (see the law above the constants). The carve brake
    // above is untouched — steering is work and `quiet` is false there anyway.
    const quiet = !steer && !b && gm < 0.18
    const coastK = quiet ? Math.max(0, Math.min(1, (s.speed - COAST_TOP) / COAST_RAMP)) : 1
    s.speed -= s.speed * ROLL * dt * keep * coastK
    s.speed = Math.max(0, Math.min(MAXV, s.speed))

    // an inherent cruise floor: gentle ground never hard-sticks — a slow
    // rider decaying on flat keeps a little roll instead of stopping dead.
    // Fast lines are untouched (floor only raises speed below CRUISE_MIN)
    // and the slope dead-stop law below is exactly as before.
    if (!s.manual && gm < 0.18 && s.speed < CRUISE_MIN) s.speed = Math.max(s.speed, CRUISE_MIN)

    // a dead stop on a slope: roll downhill instead of sticking
    // #9077 — THE ESCAPE COMMITS, two measured clauses. The old single-tick
    // fire left a dead band: a stalled equilibrium on a steep face settles
    // just above the 0.5 gate (the along-slope bleed weakens as the heading
    // creeps toward the fall line, the cruise floor refuses gm >= 0.18, the
    // pump gate refuses slope <= 0.18), so a no-input coasting rider is never
    // oriented or moved again — measured on the frozen v10/v12 streams at
    // 219ebb9: a 0.3-0.8 m/s stranded crawl for the rest of the window.
    // Clause 1 — THE ROLL IS CAPPED WHILE THE HEADING STILL FACES UPHILL and
    // full once it points downhill (slope < 0): paying through the reversal
    // uncapped launched stalled riders over crests (measured on the #3406
    // wall law — a 6 m/s shuffle armed facing UP the face crawled the crest
    // at 1.9 m/s and the cruise floor carried it over the roof, the "stuck
    // rider turned into a climber" the floor law exists to refuse). Clause 2
    // — THE COMMITMENT LASTS UNTIL THE HEADING REACHES THE FALL LINE
    // (|e| > 0.2): releasing at the contour crossing froze the heading where
    // the face's own gravity is weak (measured: the ramp strand crept at
    // 0.3-1.3 for the rest of the window — a crawl by another name). The
    // gate (speed < 0.5), the turn cap (4 rad/s) and the toll's shape are the
    // old law's own. Additive state: hashState hashes stateOf, old packs read
    // the arm falsy (the airVXZ/lastRail precedent).
    const deadStop = (s.speed < 0.5 || s.deadStopArm) && !s.manual && gm > 0.18
    let deadStopE = 0
    if (deadStop) {
        const dh = Math.atan2(-g.gz, -g.gx)
        let e = dh - s.heading
        while (e > Math.PI) e -= 2 * Math.PI
        while (e < -Math.PI) e += 2 * Math.PI
        deadStopE = e
        s.heading += Math.max(-4, Math.min(4, e)) * dt
        if (slope < 0) s.speed += G * gm * 0.8 * dt
        else s.speed = Math.min(s.speed + G * gm * 0.8 * dt, 1.5)
    }
    s.deadStopArm = deadStop && Math.abs(deadStopE) > 0.2

    if (aEdge && !manualStarted) {   // ollie — a stiffer deck pops higher (#3941 slice 20)
        s.air = true
        // #3941 slice 52 — the crest window, resolved BEFORE the wall law:
        // it only claims presses the wall gate cannot see (slope < PLANT_SLOPE),
        // so every plant the old law made stays byte-identical.
        const crest = slope < PLANT_SLOPE && slope >= CREST_SLOPE &&
            s.speed >= PLANT_SPEED && s.z >= CREST_Z0 && s.z <= CREST_Z1 &&
            s.x >= CREST_X0 && s.x <= CREST_X1
        if (slope >= PLANT_SLOPE && s.speed >= PLANT_SPEED) {
            // WALL PLANT (#3941 slice 35): the wall takes the board. The climb
            // you were carrying converts into pop; the horizontal ride pays for
            // it (KEEP). No new persistent state — the plant rides airTrick, so
            // RUN_V, pins and the replay wire stay frozen.
            const climb = s.speed * slope
            s.vy = OLLIE_VY + climb * PLANT_GAIN + s.rig.pop * RIG_POP
            // #9932: the ninth rider's factor refuses a share of this bill — the
            // kept share is 1 − (1 − PLANT_KEEP) × plantKeepOf, byte-identical at
            // 1 (the round-trip is exact on the literal); the climb→pop conversion
            // above never reads the factor — the height stays bought.
            s.speed *= 1 - (1 - PLANT_KEEP) * plantKeepOf(s.rig)
            lift(s)   // amplitude base + spend a full meter (#3941)
            s.airTrick = { t: 0, grab: null, flip: 0, flipRot: 0, rot: 0, spin: steer * 180, hold: steer !== 0, plant: true, plantPts: TRICK_PTS.WallPlant + Math.round(climb * 30) }
            s.chainClean = 0
            s.chainPts += 10
            ev(s, 'plant')
        } else if (crest) {
            // ROOF-CREST PLANT (#3941 slice 52): the shoulder under the coping
            // takes the board. Same bought height as the wall plant (climb·
            // PLANT_GAIN into vy, slice 35's law untouched) — the difference is
            // WHERE the money lands: launched from ~2.2 m on the lip and paid
            // back 70 % of the drive, so the pop carries along the roof line
            // instead of dying back on the face. Rides airTrick exactly like the
            // wall plant — no new persistent state; RUN_V, pins, replay wire and
            // the WALL PLANT pay choke at land() stay frozen.
            const climb = s.speed * slope
            s.vy = OLLIE_VY + climb * PLANT_GAIN + s.rig.pop * RIG_POP
            // #9932: the family's bill, one refusal — the same factor reads at
            // this gate too (the Linker's shape: both of the manual's losses,
            // the one factor); byte-identical at 1, height stays bought.
            s.speed *= 1 - (1 - CREST_KEEP) * plantKeepOf(s.rig)
            lift(s)   // amplitude base + spend a full meter (#3941)
            s.airTrick = { t: 0, grab: null, flip: 0, flipRot: 0, rot: 0, spin: steer * 180, hold: steer !== 0, plant: true, plantPts: TRICK_PTS.WallPlant + Math.round(climb * 30) }
            s.chainClean = 0
            s.chainPts += 10
            ev(s, 'plant')
        } else {
            s.vy = OLLIE_VY + s.speed * 0.16 + s.rig.pop * RIG_POP
            lift(s)   // amplitude base + spend a full meter (#3941)
            s.airTrick = { t: 0, grab: null, flip: 0, flipRot: 0, rot: 0, spin: steer * 180, hold: steer !== 0 }
            s.chainClean = 0
            s.chainPts += 10
            ev(s, 'ollie')
        }
    } else {
        // ride the surface
        s.x += fx * s.speed * dt
        s.z += fz * s.speed * dt
        s.x = Math.max(-BOUND, Math.min(xHiOf(s.stage), s.x))
        s.z = Math.max(-BOUND, Math.min(BOUND, s.z))
        // #10936 — the clamp holds byte-identical on purpose: the frozen
        // witness HOLDS the edge (the #8161 gate leg rides to its own edge and
        // the clamp is how), and a grazing bite was already a silent hold —
        // any sim-side response at the clamp moves every pinned route
        // (measured: 30 grindcheck pins red with a deflect, ALL GREEN without).
        // The edge's honesty is cabinet-side instead (index.jsx): the park box
        // on the lens + the pin tell chip. The sim hears no byte of it.
        const h = groundHeightAt(s.x, s.z)
        // drop-away launches: ground falls away faster than gravity can follow
        const drop = h - s.y
        if (drop < -(0.06 + 0.55 * s.speed * dt) && s.speed > 3) {
            s.air = true
            s.vy = Math.max(0.4, s.speed * Math.max(0, s.lastSlope) * 0.8)
            lift(s)   // amplitude base + spend a full meter (#3941)
            // #8520 — THE LAUNCH MARK (#3941 slice 28 grounded honesty): a rail is caught
            // off a pop, not off the flat. The drop-away launch is terrain, not a player —
            // and the cruise floor lifted deck rolls over the 1.6 along-rail gate, so the
            // gate alone no longer kept a rolling board off the lip it rolls past. tryLatch
            // refuses this mark outright: launch air never latches. Additive inside
            // airTrick — hashState hashes stateOf (curated), validRun checks ROOT keys,
            // older packs read falsy (the slice-141 cAge precedent).
            s.airTrick = { t: 0, grab: null, flip: 0, flipRot: 0, rot: 0, spin: 0, hold: false, launch: true }
            s.airVXZ = s.speed
            ev(s, 'launch')
        } else {
            // THE WALL HOLDS ITS LINE (#9011): the wall's own voice on the
            // grounded contact — a board that meets a closed wall's body (the
            // field at or above the line, and the wall IS the ground here)
            // bails into it instead of riding up the face. The grounded follow
            // has no slope limit; this is the law the crawl never had. The
            // sill's flank peaks under the line: the open notch's floor route
            // is untouched, byte-exact.
            const wf = wallFieldHeight(s.x, s.z)
            if (wf >= WALL_BODY_H && h === wf) {
                bail(s, 'THE WALL HOLDS ITS LINE')
                s.aPrev = a; s.bPrev = b; s.dPrev = !!input.down
                return s
            }
            s.y = h
        }
    }

    // letters — #3941 slice 61: the session's OWN layout banks (#3941 slice
    // 61, park.SESSIONS): same keys, same +50, same r=1.5 — only S's spot
    // moves with the seed, so every ride downstream is byte-identical.
    for (const l of lettersAt(s.seed)) {
        if (!s.letters[l.k] && Math.hypot(s.x - l.x, s.z - l.z) < LETTER_R && Math.abs(s.y - l.y) < 2.2) {
            s.letters[l.k] = true
            s.score += 50
            say(s, l.k + '!')
            ev(s, `letter:${l.k}`)
            checkGoals(s)
        }
    }
    collectPretty(s)   // gems + secret spot (#3246) — optional, win law untouched

    // combo commit: clean riding after the last trick banks it — and the
    // clock PAUSES under a manual (#8761 CHAIN CARRY: the line carries while
    // you ride it; a grounded manual no longer banks the chain out from under
    // its own trick — the manual's pay lands at its end into the still-live
    // chain, and the bank waits for the manual's own clean-ride clock, which
    // its start and end reset anyway). Air ticks never ran this block (the
    // air branch returns above), so the manual is the only pause.
    if (s.chain.length > 0 && !s.manual) {
        s.chainClean += dt
        if (s.chainClean > CHAIN_BANK_T) bank(s)
    }

    // #3941 slice 7 — counter objectives close within one tick of completing,
    // wherever the progress landed this tick (latency law, grindcheck-pinned).
    chalCheck(s)

    s.aPrev = a; s.bPrev = b; s.dPrev = !!input.down
    return s
}

/** JSON state for the contract + checks. */
export function stateOf(s) {
    // #3941 slice 45 — TEACH THE FLIP ask math (tells below): time-to-landing
    // projected onto the surface UNDER the board (the very contact test land()
    // runs at this instant), and the degrees the board can still spin at the
    // flip rate (1020°/s — slice 43's own step) across it.
    const at = s.air ? s.airTrick : null
    const yRel = s.air ? Math.max(0, s.y - groundHeightAt(s.x, s.z)) : 0
    const tLand = s.air ? (s.vy + Math.sqrt(Math.max(0, s.vy * s.vy + 2 * G * yRel))) / G : 0
    const canSpin = 1020 * tLand   // deg still reachable at flip speed (#43's step)
    return {
        tick: s.tick, score: s.score, done: s.done, won: s.won,
        phase: s.phase, mode: s.mode, seed: s.seed,
        x: Math.round(s.x * 100) / 100, y: Math.round(s.y * 100) / 100, z: Math.round(s.z * 100) / 100,
        heading: Math.round(s.heading * 1000) / 1000, speed: Math.round(s.speed * 100) / 100,
        vy: Math.round(s.vy * 100) / 100, slope: Math.round(s.lastSlope * 1000) / 1000,
        air: !!s.air, grinding: !!s.grind, manual: !!s.manual,
        // #4080 item 4: the LIVE landing-grace counter (MANUAL_GRACE, armed at
        // every touchdown and counted down on the ground) — stateOf is the
        // presentation channel and additive by precedent (`manualPts`, `squash`
        // and the whole slice-11 teach view ride it; hashState hashes the raw
        // sim, so RUN_V, pins and the replay wire stay frozen). The teach chip
        // reads the same counter the sim arms the manual gate by.
        manualT: Math.round(Math.max(0, s.manualT) * 1000) / 1000,
    // flip tell (#3233 item 4): read-only — hashState hashes the sim, not this
    airFlip: !!(s.air && s.airTrick && s.airTrick.flip),
    airFlipTurns: s.air && s.airTrick && s.airTrick.flip ? (s.airTrick.flipTurns || 1) : 0,
    // #3941 slice 120 — the nollie stamp on the wire (read = commit): QA legs
    // see the modifier was held AT the press, mid-air, before the bank pays
    // the composed name. Presentation-channel additive like airFlip above —
    // hashState hashes the raw sim, so RUN_V, pins and the replay wire stay
    // frozen.
    airNollie: !!(s.air && s.airTrick && s.airTrick.nollie),
        // manual identity (#3233 tail): the live name + the value it WOULD pay
        // if released this tick — the same law the commit uses, so the chip can
        // never over-promise. Additive; packIn and the replay wire untouched.
        manualName: s.manual ? (() => { const n = manualHalfTurns(s.manual.rot || 0); return n <= 0 ? 'MANUAL' : `MANUAL ${n * 180}` })() : null,
        manualPts: s.manual ? pay(s, manualSpinPts(manualHalfTurns(s.manual.rot || 0)) + Math.round(s.manual.t * 70)) : 0,
        grindBal: s.grind ? Math.round(s.grind.bal * 1000) / 1000 : 0,
        railGrab: s.grind && s.grind.grab ? s.grind.grab : null,
        // #3941 slice 91: the rail's side on the wire (0 off-rail, ±1 grinding;
        // 0 for pre-slice-91 resumed sims — the same default the pose reads).
        // Presentation-channel additive like railGrab. (hashState hashes
        // stateOf's JSON, so grind-era sample hashes shift with the key — no
        // pin compares hashes across versions; determinism laws re-hash both
        // sides in-version. RUN_V and the replay wire stay frozen.)
        grindSide: s.grind ? (s.grind.side || 0) : 0,
        // #3941 slice 141: the refused share above the toll, in hundredths —
        // exactly the extra fraction of along-speed the latch kept beyond
        // RAIL_TOLL (read = commit: the harness recomputes vt from it).
        // Presentation-channel additive like grindSide above; bare grinds and
        // stale holds both read 0 — credit 0 ≡ the bare toll, economically true
        // for both. (hashState hashes stateOf's JSON, so grind-era sample
        // hashes shift with the key — no pin compares hashes across versions;
        // RUN_V and the replay wire stay frozen.)
        grindSq: s.grind ? (s.grind.sq || 0) : 0,
        // #3941 slice 145 — the live spark premium as a percent (read = commit):
        // 0 on plaza-height steel, ~67 on the roof, ~91 on the deckedge; while a
        // stall holds a high lip it reports that lip too. Presentation-channel
        // additive like grindSq above — hashState hashes stateOf's JSON, so runs
        // that store hashes move with it (this slice's ECONOMY bumps RUN_V anyway).
        grindRisk: (s.grind || s.stall) ? Math.round((lipPay(s.y) - 1) * 100) : 0,
        // #3941 slice 147 — the live FALL price as a percent (read = commit): the
        // very premium bail() just multiplied the tumble clock by, spoken only
        // while the rider is on the ground. A rig SAVE zeroes it — the kit
        // absorbed the slam, there is no premium to name. Presentation-channel
        // additive like grindRisk above — hashState hashes stateOf's JSON, so runs
        // that store hashes move with the key — no pin compares hashes across
        // versions; RUN_V and the replay wire stay frozen.
        bailRisk: s.phase === 'tumble' ? (s.fallRk || 0) : 0,
        // #3941 slice 148 — the ground's bill as points (read = commit,
        // post-clamp): what bail() actually took off the bank at the crash,
        // spoken only while the rider is down; 0 on plaza slams and kit saves.
        // Presentation-channel additive like bailRisk above — hashState hashes
        // stateOf's JSON, so runs that store hashes move with the key — no pin
        // compares hashes across versions; RUN_V and the replay wire stay frozen.
        bailCut: s.phase === 'tumble' ? (s.fallCut || 0) : 0,
        // #3941 slice 149 — THE WARNING IS ALIVE-ONLY: the live danger percent
        // (close × expensive, 0..100) spoken exactly while a line stands on
        // steel — grind or stall. It DIES at the crash tick (the bill takes the
        // channel: fallRisk/bailCut speak the aftermath, tell: commits the last
        // live number); 0 everywhere else. Additive: old packs read undefined → 0.
        riskTell: (s.grind || s.stall) ? (s.tell || 0) : 0,
        dare: (s.darePeak || 0) >= TELL_WARN ? Math.round(s.darePeak * DARE_GAIN + simmerPts(s)) : 0,   // #3941 slice 150 — the PENDING cash: what a clean landing from here right now would pay (the dare survives the clean exit that riskTell does not — it lives until the feet or the concrete settles it). #3941 slice 151 — the pending cash SIMMERS: the wire speaks peak × DARE_GAIN + the dwell so far, the same number the landing will pay (read = commit)
        // #3941 slice 153 — the simmer's LIVE voice: the pending premium as
        // points (the dare above's simmer share, 0..100), the raw loud-dwell
        // clock it cooked from (seconds of hot steel — the same number the
        // law-side ladder prices), and the dominant kitchen's name ('RAIL' |
        // 'STALL' | 'BOTH' | ''). Presentation-channel additive like dare
        // above — the MONEY reads only the one purse; these name it for the
        // cabinet and the legs. Old packs read undefined → 0 / ''.
        dareSimmer: simmerPts(s),
        dareDwell: s.dareSizzle || 0,
        dareSrc: dareSrcOf(s),
        // #3941 slice 218 — the bonus's LIVE voice: the pending balance-out as
        // points (what a clean detach from here right now would pay — the hold
        // so far, through the same free window and cap the law prices). The
        // purse is the bonus's own (it pays at the detach, never in the dare);
        // this names it for the cabinet and the legs. Additive: old packs read
        // undefined → 0.
        balOut: balOutPts(s),
        // #3941 slice 142: the steel the rider is actually on — 'coping' | 'deck' |
        // 'rail' | '' (off rail), read off the grind's own rail index (read = commit;
        // the same lookup the sim priced vt by a moment earlier). Presentation-channel
        // additive like grindSq above — hashState hashes stateOf's JSON, so grind-era
        // sample hashes shift with the key — no pin compares hashes across versions;
        // RUN_V and the replay wire stay frozen.
        grindSteel: s.grind && RAILS[s.grind.ri] ? steelOf(RAILS[s.grind.ri]) : '',
        // #3941 slice 217 (#7901) — THE LINE READS (read = commit): the paid
        // links standing (railLineN, 0 = no line) and whether the window is
        // STILL OPEN — the combo chip names the tier while the line lives and
        // goes quiet the tick it dies, so the readout can never over-promise
        // a link the window already lost. Presentation-channel additive like
        // grindSteel above; old packs read undefined → 0. (hashState hashes
        // stateOf's JSON — the determinism laws re-hash both sides in-version;
        // RUN_V and the replay wire stay frozen.)
        lineN: s.railLineN || 0,
        // #8220 (Jon's #8248-C answer) — the line's window is the STANDARD law
        // for every rider: the Linker's sig moved to the manual's own losses
        // (manualKeepOf above), so the chip's window reads the one window the
        // sim links by — read = commit, the readout never goes quiet on a link
        // the sim would still pay.
        lineLive: (s.railLineN || 0) >= 1 && s.lastRail >= 0 && s.lastRailT <= RAIL_LINE_WINDOW ? 1 : 0,
        // #4080 item 6: the live AIR grab name (the cruise→pose ease target),
        // presentation-channel additive like railGrab above — hashState hashes
        // the raw sim, so RUN_V, pins and the replay wire stay frozen.
        airGrab: s.air && s.airTrick && s.airTrick.grab ? s.airTrick.grab : null,
        // #3941 slice 37: the held-spin target on the state wire — QA legs read
        // what the rider committed (and whether the hold grew it) while airborne.
        airSpin: s.air && s.airTrick ? s.airTrick.spin : 0,
        // #3941 slice 43 (#4291): the plant ride on the wire — the teach chip
        // names the roll-off revert while the board is committed to a plant
        // (the exact flag slice 42's waiver pays by). Presentation-channel
        // additive like airSpin — hashState hashes the raw sim, so RUN_V,
        // pins and the replay wire stay frozen.
        airPlant: s.air && s.airTrick ? s.airTrick.plant === true : false,
        // #9419 (squad slice — the line trace): does the air carry a priced
        // trick element (grab/spin/flip/plant — the very elements land() and
        // latch pay)? NOT merely the slot: every ollie opens an airTrick, so
        // the gate reads the elements themselves — a plain ollie draws no
        // trace, because it is not a trick and pays nothing. The cabinet's
        // rotation arc rides this gate. Presentation-channel additive like
        // airPlant above — hashState hashes the raw sim, so RUN_V, pins and
        // the replay wire stay frozen.
        airTrickOn: !!(s.air && s.airTrick && (s.airTrick.grab || s.airTrick.flip || s.airTrick.plant || s.airTrick.spin !== 0)),
        // #3941 slice 38: the manual's live committed target (mirror of airSpin)
        manualTarget: s.manual ? (s.manual.target || 0) : 0,
        // #3941 slice 39: the two windows the teach chip names the ask by,
        // presentation-channel additive like manualTarget above (hashState hashes
        // the raw sim — RUN_V, pins and the replay wire stay frozen). arm = steer
        // can still commit this manual (capture window t < 0.6 s, slice-38's own
        // constants); hold = the continuous steer that buys the next half-turn is
        // still alive.
        manualArm: s.manual ? !s.manual.spin && s.manual.t < 0.6 : false,
        manualHold: s.manual ? !!s.manual.hold : false,
        // #3941 slice 45 — TEACH THE FLIP: the ask mirror + the two honest
        // windows (slice 39's manualArm/manualHold doctrine at flip granularity).
        // `airFlipHold` = B still alive from the kick (the flag slice 43's catch
        // extends off); `flipAsk` = a flip still un-pressed and a FULL single
        // rotation reaches its catch inside the projected air; `dflipAsk` = the
        // ask is alive and a FULL second rotation reaches the second catch.
        // Both thresholds are the CATCH (FLIP_DEG·turns) while the pay margins
        // are catch − FLIP_SLACK − pad (lines in land()/latch above), so the
        // chip sits strictly above danger: it never names a flip the air won't
        // pay. Presentation-channel additive — hashState hashes the raw sim,
        // so RUN_V, pins and the replay wire stay frozen.
        airFlipHold: !!(at && at.flip && at.flipHold),
        flipAsk: !!(at && !at.flip && canSpin >= FLIP_DEG),
        dflipAsk: !!(at && at.flip && at.flipHold && (at.flipTurns || 1) === 1
            && canSpin >= FLIP_DEG * FLIP_MAX_TURNS - Math.abs(at.flipRot || 0)),
        stall: !!s.stall,
        stallT: s.stall ? Math.round(s.stall.t * 100) / 100 : 0,
        stallBal: s.stall ? Math.round(s.stall.bal * 1000) / 1000 : 0,
        // big air (#3941): live amplitude above the launch point + whether THIS
        // air has crossed the pay threshold, and the last paid air (HUD truth —
        // same law the payout in land() uses, so the chip can't over-promise).
        airRise: s.air ? Math.round((s.airTop - s.launchY) * 100) / 100 : 0,
        airBig: s.air && bigAir(s.airTop - s.launchY) !== null,
        lastAir: s.lastAir,
        // switch stance (#3941 slice 3): the ONE HUD tell — the chip reads
        // exactly the flag the economy pays by, so it can never lie.
        stance: s.sw ? 'switch' : 'regular',
        // special meter (#3941 slice 4): the same honesty — charge is the
        // meter itself, specialT is the exact clock the ×2 pays by.
        charge: s.charge, specialReady: s.charge >= SPECIAL_MAX,
        specialT: Math.round(s.specialT * 10) / 10, specialCount: s.specialCount,
        // challenge routing (#3941 slice 5): the live objective index (3 = the
        // whole tour) + the revert count the second objective gates on — the
        // chip reads the same flags the payouts fired by.
        chal: s.chal, chalRev: s.revCount,
        // career stages (#3941 slice 7): the ladder rung, its tour length, the
        // crown flag, and the ACTIVE objective's live progress — all read from
        // the same tables the gates close by (read = commit, #3233).
        stage: s.stage, tourLen: tourOf(s).length, stageClear: !!s.stageClear,
        objProgress: objProgress(s),
        chain: s.chain.length, chainPts: Math.round(s.chainPts), mult: mult(s),
        // rig winks (#3941 slice 20): the exact units the run rides and the
        // save still in the pocket — the chip reads the same numbers the
        // physics paid by (read = commit, #3233).
        rig: { ...s.rig }, saveLeft: s.saveLeft, saveCnt: s.saveCnt,
        // save banks (#3941 slice 23): the live deposit toward the next save —
        // the chip reads the same fraction the bank law pays by (read = commit).
        saveBank: Math.round(s.saveBank * 100) / 100,
        // spot sentence (#3941 slice 21): the three flags the payout gates by,
        // exposed exactly as the sim carries them (read = commit, #3233) —
        // the chip shows the live ask, the results screen the earned line.
        // #slice 27: spotPts is the exact money the sentence paid (0 until it
        // does) — the gold chip and the card print this, never a constant.
        spotArmed: !!s.spotArmed, spotOut: !!s.spotOut, spotDone: !!s.spotDone,
        spotPts: Math.round(s.spotPts),
        letters: s.letters, gapDone: s.gapDone, goalsDone: s.goalsDone,
        gems: gemCount(s.gemBits), gemTotal: GEMS.length, gemsAll: s.gemsAll, secret: s.secretFound,
        timeLeft: Math.round(s.timeLeft * 10) / 10,
        stats: s.stats,
    }
}

/** Pack/unpack one tick of pads for the cabinet's run-replay log (#3225).
 *  Pure + total: the cabinet logs packIn(input) each played tick, and a replay
 *  re-steps step(s, unpackIn(word)) from the same seed — byte-identical. */
export const packIn = i =>
    (i.left ? 1 : 0) | (i.right ? 2 : 0) | (i.up ? 4 : 0) | (i.down ? 8 : 0) | (i.a ? 16 : 0) | (i.b ? 32 : 0)
export const unpackIn = p => ({
    left: !!(p & 1), right: !!(p & 2), up: !!(p & 4), down: !!(p & 8), a: !!(p & 16), b: !!(p & 32),
})

/** Replay window law (#3225): the last 10 s of the line; a run shorter than
 *  REPLAY_MIN was barely skating. Exported so the trigger law below and the
 *  cabinet share one number instead of two that can drift. */
export const REPLAY_MAX = 600
export const REPLAY_MIN = 120

/** Does this finished run earn a replay? (#3374)
 *  Long enough to be worth watching, OR it banked at least one letter —
 *  the near-miss (letters in, dead before 2 s) teaches what got away
 *  instead of vanishing straight to the results card. Letterless short
 *  runs keep the old silent card; the 10 s window law is untouched. */
export const replayWorthy = (ticks, lettersGot) =>
    ticks >= REPLAY_MIN || lettersGot >= 1

/** Session best-line law (#3374): the attract card remembers the best run of
 *  this page load (memory only — persisting/exporting runs is its own stage).
 *  Higher score wins; tie → more letters banked; second tie → newer run. */
export const betterLine = (prev, run) => {
    if (!prev) return run
    if (!run) return prev
    if (run.score !== prev.score) return run.score > prev.score ? run : prev
    if ((run.letters || 0) !== (prev.letters || 0)) return (run.letters || 0) > (prev.letters || 0) ? run : prev
    return run
}

/** Strict all-time law (#3381): the stored record falls to strictly more
 *  score, or an equal score with strictly more letters — recency alone never
 *  fakes a record. The badge and the storage write both read this law; it is
 *  the unambiguous subset of betterLine (#3374), where a full tie goes to
 *  the newer run. */
export const beatsLine = (prev, run) => {
    if (!prev) return true
    if (run.score !== prev.score) return run.score > prev.score
    return (run.letters || 0) > (prev.letters || 0)
}

/** Share codec (#3381) — a line is seed + pads, and one packed pad word is
 *  exactly six bits, so the wire is one URL-safe char per tick: no bit
 *  twiddling, no run-length ambiguity, and the round-trip is exact. Code =
 *  seed · score · ticks · body (numbers in canonical base36, which lets
 *  decode reject non-canonical junk). Total: garbage, oversized or
 *  out-of-alphabet input decodes to null — never throws, never half-rides.
 *  #9571: an OPTIONAL fifth clause — the rig — rides after the body when the
 *  line was skated on a body worth naming (the nine RIG_WIRE_KEYS in wink
 *  hundredths, four B64 chars a slot); a barefoot line keeps the four-part
 *  shape byte-identical, and every pre-clause code still decodes.
 *  #9585: an OPTIONAL clause after the rig — the rung — rides as ONE base36
 *  char when the record was skated on a rung worth naming; stage 0 keeps the
 *  pre-clause shape byte-identical. The two clause shapes never collide (32
 *  chars vs 1), so the form stays canonical both ways. */
export const SHARE_MAX_TICKS = 7500     // the full 2:00 clock, plus settle headroom
export const SHARE_MAX_CODE = 8192
const RIG_SLOT_MAX = 36 ** 4 - 1        // #9571: four B64 chars per wire slot — 16796.15 in wink units
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'
const B64V = Object.fromEntries([...B64].map((c, i) => [c, i]))
export function encodeLine(line) {
    if (!line || !Array.isArray(line.log) || line.log.length < 1 || line.log.length > SHARE_MAX_TICKS) return null
    if (!Number.isInteger(line.seed) || line.seed < 0 || line.seed > 0xffffffff) return null
    if (!Number.isInteger(line.score) || line.score < 0) return null
    let body = ''
    for (const w of line.log) {
        if (!Number.isInteger(w) || w < 0 || w > 63) return null
        body += B64[w]
    }
    // #9571 — THE RIG RIDES THE SHARE WIRE TOO: the guest demo must re-live
    // the record's physics, not a stranger's. The optional fifth clause
    // carries the nine wire keys (RIG_WIRE_KEYS — the bank's closed set) in
    // wink hundredths, four B64 chars a slot: the slot map is bijective, so
    // the form is canonical and junk (length, alphabet) refuses the whole
    // code. The clause rides only when the rig rides SOMETHING — an all-zero
    // (or absent) rig leaves the code four-part, byte-identical to the
    // pre-clause shape, so a barefoot host shares the old code shape and a
    // v1-era code is the same words. A slot over the wire cap refuses the
    // code like an oversized log; validRig is the junk bar (the bank's own).
    let rigPart = ''
    if (line.rig !== undefined && line.rig !== null) {
        if (!validRig(line.rig)) return null
        let any = false
        for (const k of RIG_WIRE_KEYS) {
            const h = Math.round((line.rig[k] || 0) * 100)
            if (h > RIG_SLOT_MAX) return null
            if (h > 0) any = true
            rigPart += B64[Math.floor(h / 46656) % 36] + B64[Math.floor(h / 1296) % 36]
                + B64[Math.floor(h / 36) % 36] + B64[h % 36]
        }
        if (!any) rigPart = ''
    }
    // #9585 — THE STAGE RIDES THE SHARE WIRE TOO: a stage-2 record's guest
    // must re-live the rung it earned, not the plaza's rung 0. The optional
    // clause after the rig carries the rung as ONE base36 char (bijective, so
    // canonical): the clause rides only when the record rode a rung worth
    // naming — stage 0 (or absent) leaves the code at its pre-clause shape,
    // byte-identical, so a stage-less host shares the old code and every
    // pre-clause code still decodes. Junk refuses the whole code: a
    // non-integer, a negative, or a rung clampStage would clamp to 0
    // (over-cap — the wire is a closed set; a ladder past 36 rungs widens the
    // clause, the same note the rig's closed key set carries).
    let stagePart = ''
    if (line.stage !== undefined && line.stage !== null) {
        if (!Number.isInteger(line.stage) || line.stage < 0 || line.stage >= STAGES.length) return null
        if (line.stage > 0) stagePart = B64[line.stage]
    }
    const code = `${line.seed.toString(36)}.${line.score.toString(36)}.${line.log.length.toString(36)}.${body}` + (rigPart ? `.${rigPart}` : '') + (stagePart ? `.${stagePart}` : '')
    return code.length <= SHARE_MAX_CODE ? code : null
}
export function decodeLine(code) {
    if (typeof code !== 'string' || code.length < 3 || code.length > SHARE_MAX_CODE) return null
    const parts = code.split('.')
    if (parts.length !== 4 && parts.length !== 5 && parts.length !== 6) return null
    const [seedS, scoreS, ticksS, body, fifthS, sixthS] = parts
    const seed = Number.parseInt(seedS, 36)
    const score = Number.parseInt(scoreS, 36)
    const ticks = Number.parseInt(ticksS, 36)
    if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff || seed.toString(36) !== seedS) return null
    if (!Number.isInteger(score) || score < 0 || score.toString(36) !== scoreS) return null
    if (!Number.isInteger(ticks) || ticks < 1 || ticks > SHARE_MAX_TICKS || ticks.toString(36) !== ticksS) return null
    if (!body || body.length !== ticks) return null
    const log = new Array(ticks)
    for (let i = 0; i < ticks; i++) {
        const v = B64V[body[i]]
        if (v === undefined) return null
        log[i] = v
    }
    // #9571 + #9585: the clauses. The fifth part is the rig (nine wire keys
    // in RIG_WIRE_KEYS order, four B64 chars each in wink hundredths) OR —
    // the shape a barefoot record shares — ONE base36 char naming the rung;
    // the sixth part is the stage clause after a rig. The two shapes never
    // collide (32 chars vs 1), so the form stays canonical; length, alphabet
    // or over-cap junk refuses the whole code. A clause that rides nothing
    // decodes to absence — the barefoot/rung-0 floor, the same words as a
    // pre-clause code. The wire's precision is hundredths (no real rig value
    // is below it — stances are multiples of 0.05), and the decode is the
    // wire's integer over 100, so the round-trip with encodeLine is exact.
    const rigClause = (s) => {
        if (s.length !== RIG_WIRE_KEYS.length * 4) return null
        const r = {}
        for (let ki = 0; ki < RIG_WIRE_KEYS.length; ki++) {
            let h = 0
            for (let j = 0; j < 4; j++) {
                const v = B64V[s[ki * 4 + j]]
                if (v === undefined) return null
                h = h * 36 + v
            }
            if (h > 0) r[RIG_WIRE_KEYS[ki]] = h / 100
        }
        return Object.keys(r).length === 0 ? undefined : r
    }
    const stageChar = (s) => {
        const v = B64V[s]
        if (v === undefined || v >= STAGES.length) return null   // alphabet junk or over-cap
        return v > 0 ? v : undefined                             // rung 0 rides nothing
    }
    let rig, stage
    if (parts.length === 5) {
        if (fifthS.length === RIG_WIRE_KEYS.length * 4) rig = rigClause(fifthS)
        else stage = stageChar(fifthS)
        if (rig === null || stage === null) return null
    } else if (parts.length === 6) {
        rig = rigClause(fifthS)
        stage = stageChar(sixthS)
        if (rig === null || stage === null) return null
    }
    const out = { seed, score, log }
    if (rig !== undefined) out.rig = rig
    if (stage !== undefined) out.stage = stage
    return out
}

/** Stored-bank law (#3381): what may live in localStorage — the same shape
 *  the attract bank rides (a bankable line with honest numbers), so a corrupt
 *  or hand-edited store falls back to a plain cold plaza instead of parading
 *  a fake record behind the title. #3476: the bank is the cabinet's own
 *  shelf, so it rides the whole free clock (RUN_MAX) — a 3-minute line that
 *  waited mid-run must not lose its record on the next visit. The SHORTER
 *  SHARE_MAX_TICKS law stays the wire cap (encodeLine): share codes stay
 *  short and honest, long lines just replay locally. */
// #9561 — THE RIG RIDES THE WIRE: the bank now carries the run's rig, so the
// rival ghost re-lives the record on the body it recorded on (#7970: the
// rider's stance MULTIPLIES the rig — pop/roll/land — and a ghost on a
// default body races physics the record never rode). applyRig is the junk-safe
// door at arm time (missing, non-finite or negative reads 0 — barefoot is the
// floor); the bank law is stricter than the floor: a rig field that is not a
// finite non-negative number refuses the whole bank, like any other corruption.
// Absence is honest — v1 banks predate the field and re-live barefoot,
// byte-identical to slice 6's shape. The key set is the nine applyRig reads;
// a future sig key rides by adding it here (the wire stays a closed set —
// #9932 added the ninth: THE PLANTER's `plantKeep`).
export const RIG_WIRE_KEYS = ['pop', 'roll', 'save', 'land', 'ladderMax', 'manualKeep', 'biteKeep', 'chainKeep', 'plantKeep']
export const validRig = (r) => !!r && typeof r === 'object' && !Array.isArray(r)
    && RIG_WIRE_KEYS.every((k) => r[k] === undefined
        || (typeof r[k] === 'number' && Number.isFinite(r[k]) && r[k] >= 0))

export const validBank = (b) => !!b && typeof b === 'object' && !Array.isArray(b) && b.v === 1
    && Number.isInteger(b.seed) && b.seed >= 0 && b.seed <= 0xffffffff
    && Array.isArray(b.log) && b.log.length >= REPLAY_MIN && b.log.length <= RUN_MAX
    && b.log.every((w) => Number.isInteger(w) && w >= 0 && w <= 63)
    && Number.isInteger(b.score) && b.score >= 0
    && Number.isInteger(b.letters) && b.letters >= 0 && b.letters <= 5
    && typeof b.won === 'boolean'
    // #3941 slice 7: banks may name the stage they were skated on so the rival
    // ghost re-lives the record on ITS ladder rung. v1 banks predate the field —
    // honest absence means stage 0 (the only stage that existed); a junk value
    // is refused like any other corruption.
    && (b.stage === undefined || (Number.isInteger(b.stage) && b.stage >= 0 && b.stage < STAGES.length))
    // #9561: the rig rides the bank (law above) — junk refuses the bank, and
    // honest absence re-lives the record barefoot.
    && (b.rig === undefined || validRig(b.rig))

// ── career ladder persistence (#3941 slice 7) — the shelf remembers how far
// you climbed. `unlocked` = highest reachable stage index; a crown raises it.
// Slice 169: `done` = the top rung has been crowned at least once — the
// ladder's finale flag. Wire-compatible both ways: a v1 store WITHOUT the
// field stays valid (it reads false), and a reader that predates the field
// ignores it. Read is as strict as every other store here: junk falls back
// to rung 0, and a junk `done` refuses the whole store like any corruption.
export const STAGES_KEY = 'grindcity.stages.v1'
export const packStages = (unlocked, done) =>
    JSON.stringify({ v: 1, unlocked: Math.max(0, Math.min(STAGES.length - 1, unlocked)), done: !!done })
export const validStageStore = (o) => !!o && typeof o === 'object' && !Array.isArray(o) && o.v === 1
    && Number.isInteger(o.unlocked) && o.unlocked >= 0 && o.unlocked < STAGES.length
    && (o.done === undefined || typeof o.done === 'boolean')

export function hashState(s) {
    let h = 2166136261
    const str = JSON.stringify(stateOf(s))
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) }
    return h >>> 0
}

// ── waiting line (#3470) — the run outlives the page ──────────────────────
// The contract's snapshot/restore plus the localStorage mid-run save ride one
// pack: the plain sim state + the cabinet's pad log (the same words the replay
// engine steps, #3225). The README long claimed sim state "holds functions" —
// stale: makeGame returns a fully plain object (normals are derived in art.js
// at draw time), so a JSON round trip is EXACT, and determinism (pure + seeded,
// rng in state.rng) makes restore identical to never having left.
// validRun is the validBank law for a paused run: wrong shape, wrong schema
// (an older engine's store), a finished run or hand-edited junk never resumes.
// Bump RUN_V when sim state changes shape — old waiting lines then retire.
// #3476: packs carry the wall clock (`ms`) and a line older than a day
// retires — yesterday's grind is stale concrete, not a waiting friend.
// A missing stamp is junk (strict), so a hand-made pack can't dodge the age law.
// #3941 slice 1: sim state grows launchY/airTop/lastAir (big-air amplitude) —
// waiting lines saved by the old shape retire rather than resume a foreign sim.
// #3941 slice 3: sim state grows `sw` (the switch stance) — v3 packs retire at RUN_V 4.
// #3941 slice 4: sim state grows charge/specialT/specialCount (special meter)
// — v4 packs retire at RUN_V 5 rather than resume a meter-blind engine.
// #3941 slice 5: sim state grows chal/revCount (challenge routing)
// — v5 packs retire at RUN_V 6 rather than resume a goal-blind engine.
// #3941 slice 7: sim state grows stage/stageClear/railGrabCnt/megaCnt/
// stallCnt/swTrickCnt (career stages) — v6 packs retire at RUN_V 7 rather
// than resume a ladder-blind engine.
// #3941 slice 20: sim state grows rig/saveLeft/saveCnt (the rig wink) —
// v7 packs retire at RUN_V 8 rather than resume a wink-blind engine.
// #3941 slice 21: sim state grows spotArmed/spotOut/spotDone (the SPOT
// LINE sentence) — v8 packs retire at RUN_V 9 rather than resume a
// spot-blind engine.
// #3941 slice 23: sim state grows saveBank (the pads' slam-save bank) —
// v9 packs retire at RUN_V 10 rather than resume a bank-blind engine.
// #3941 slice 27: sim state grows spotPts (the SPOT line's paid money, now
// scaled by the line's depth) — v10 packs retire at RUN_V 11 rather than
// resume a payout-blind engine.
// #3941 slice 141: sim state grows cAge (the compress clock, slice 141) —
// v11 packs retire at RUN_V 12 rather than resume a clock-blind engine: a
// ↓ held across the resume would restart its age at one tick and phantom-
// refund a stale hold into a fresh one.
export const RUN_V = 12
export const RUN_MAX = FREE_TIME * 60 + 600   // the 5:00 free clock + settle headroom
export const RUN_MAX_AGE_MS = 24 * 60 * 60 * 1000

export function packRun(s, log, flow) {
    const sim = JSON.parse(JSON.stringify(s))
    sim.events = []                       // drained — sound is not state
    const pack = { v: RUN_V, ms: Date.now(), seed: s.seed, mode: s.mode, tick: s.tick, sim, log: log.slice() }
    // #3941 slice 193 — the flow contract rides the pack: the cabinet's tracked
    // bytes (the run's peak tier and held ticks) are state at the save boundary,
    // so they save with the run. Optional + additive — a bare pack still
    // validates (#4510's precedent) — and deep-copied like the sim, so a later
    // mutation of either side can't reach into the other.
    if (flow) pack.flow = JSON.parse(JSON.stringify(flow))
    return pack
}

export function unpackRun(r) {
    if (!validRun(r)) return null
    const s = JSON.parse(JSON.stringify(r.sim))   // fresh deep copy — one snapshot may be restored many times (#381)
    s.events = []
    return s
}

export function validRun(r) {
    if (!r || typeof r !== 'object' || Array.isArray(r)) return false
    if (r.v !== RUN_V) return false
    if (!Number.isInteger(r.ms) || r.ms <= 0) return false
    if (Date.now() - r.ms > RUN_MAX_AGE_MS) return false    // #3476: a day old, and the line has gone home
    if (!Number.isInteger(r.seed) || r.seed < 0 || r.seed > 0xffffffff) return false
    if (r.mode !== 'run' && r.mode !== 'free') return false
    if (!Number.isInteger(r.tick) || r.tick < 0) return false
    if (!Array.isArray(r.log) || r.log.length > RUN_MAX) return false
    if (!r.log.every((w) => Number.isInteger(w) && w >= 0 && w <= 63)) return false
    const s = r.sim
    if (!s || typeof s !== 'object' || Array.isArray(s)) return false
    // schema check: today's makeGame keys, exactly — truncation, drift or
    // hand-edited extras all refuse the resume instead of crashing the ride
    const schema = Object.keys(makeGame(r.seed, r.mode)).sort().join(',')
    if (Object.keys(s).sort().join(',') !== schema) return false
    if (s.seed !== r.seed || s.mode !== r.mode || s.tick !== r.tick) return false
    if (r.log.length !== s.tick) return false    // the log spans the run from tick 0 — exact, not approximate
    if (s.phase !== 'play' || s.done !== false || s.won !== false) return false
    if (!Number.isInteger(s.stage) || s.stage < 0 || s.stage >= STAGES.length) return false
    if (typeof s.stageClear !== 'boolean') return false
    if (typeof s.spotArmed !== 'boolean' || typeof s.spotOut !== 'boolean' || typeof s.spotDone !== 'boolean') return false
    if (!Number.isInteger(s.spotPts) || s.spotPts < 0) return false
    if (!Number.isInteger(s.rng) || s.rng < 0) return false
    if (s.score < 0 || s.timeLeft < 0) return false
    for (const k of ['x', 'y', 'z', 'heading', 'speed', 'vy', 'lastSlope', 'chainPts']) {
        if (typeof s[k] !== 'number' || !Number.isFinite(s[k])) return false
    }
    if (!Array.isArray(s.chain) || !s.chain.every((n) => typeof n === 'string')) return false
    if (typeof s.msg !== 'string' && s.msg !== null) return false
    for (const k of ['grind', 'stall', 'manual', 'airTrick']) {
        if (!(s[k] === null || (typeof s[k] === 'object' && !Array.isArray(s[k])))) return false
    }
    // #3941 slice 193 — the flow contract, when present, validates strictly:
    // shape and bounds only (the cabinet's tracked bytes ride the pack; the sim
    // never learns the keep vocabulary, so this is structural — the same
    // honesty as the schema check above). Legacy bare packs still validate
    // (#4510's precedent): the key is optional, but once present it is exact.
    if ('flow' in r) {
        const f = r.flow
        if (!f || typeof f !== 'object' || Array.isArray(f)) return false
        if (!Number.isInteger(f.peak) || f.peak < 0 || f.peak > 3) return false
        const h = f.holds
        if (h !== null) {
            if (!h || typeof h !== 'object' || Array.isArray(h)) return false
            if (!Array.isArray(h.ticks) || h.ticks.length !== 4 || !h.ticks.every((n) => Number.isInteger(n) && n >= 0)) return false
            if (h.tier !== null && (!Number.isInteger(h.tier) || h.tier < 0 || h.tier > 3)) return false
            if (h.tick !== null && (!Number.isInteger(h.tick) || h.tick < 0)) return false
            // cross-field honesty: held credit can never be stamped beyond the
            // pack's own tick — the ride is credited where it lands, never in a
            // future the save didn't reach.
            if (h.tick !== null && h.tick > r.tick) return false
        }
    }
    return true
}
