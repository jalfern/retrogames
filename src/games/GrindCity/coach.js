// GRIND CITY — the first-run coach (#3941 slice 11, #3964 finding 4; #4080 slice 14).
// The classics taught by standing at the park: pump, pop, grab — plus the two
// signature extra verbs the genre teaches explicitly: the manual on landing and
// the rail grind (slice 14), and since slice 30 the push off flat ground.
// Shown at the moment they apply and never repeated once demonstrated (slice 35
// adds the eighth: the plant; slice 39 the ninth: the manual's spin ask; slice 43 the tenth:
// the revert, live-only; slice 45 the eleventh + twelfth: the flip and its
// double, live-only; slice 132 the thirteenth: the rung climb, live-only —
// slice 133 taught it from the plate: the RUNG loop (v11) now rides the beat;
// slice 153 the fourteenth: the dare cash-out, live-only; #5517 the
// fifteenth: the tell's quiet rise, live-only).
// Pure module: decides
// from the VISIBLE state only
// (stateOf shape + the cabinet-tracked airT and the sim's own manualT grace
// counter, exposed on stateOf), total over junk, no DOM.
// The cabinet owns the timers, the store (grindcity.hints.v1) and the chip; the
// sim never hears about any of this.

export const HINT_TTL = 8            // seconds of mercy before a hint steps aside

// One hint per beat of the pump → transition → air → landing → rail loop,
// phone-brief text.
export const HINTS = [
    { id: 'pump', text: 'HOLD B ON A SLOPE — PUMP FOR SPEED' },
    { id: 'ollie', text: 'TAP A AT THE LIP — OLLIE, FLY IT' },
    { id: 'grab', text: 'HOLD A IN AIR — GRAB FOR POINTS' },
    { id: 'manual', text: 'PRESS A ON LANDING — RIDE A MANUAL' },
    { id: 'grind', text: 'HOLD B ON A RAIL — GRIND IT' },
    { id: 'spot', text: 'LAND A GRIND CLEAN — SPOT +600' },
    // #3941 slice 30 — the push, named. The slice-29 verb had no lesson: riders
    // found it by accident or not at all (the #3406 complaint's other half).
    { id: 'push', text: 'HOLD B ON FLAT — PUSH TO ROLL' },
    // #3941 slice 35 — the wall, named. The park's steepest surfaces (pipe
    // walls, the south quarterpipe) reach 1.6 m/m; since slice 35 they pay.
    { id: 'plant', text: 'TAP A ON A WALL — PLANT FOR AIR' },
    // #3941 slice 43 (#4291) — the glue, named. Slice 42 made plant→revert
    // reliable; the chip teaches the connective half right where the combo
    // lives. Live-only like plant and manspin: no card word, no demo loop.
    { id: 'revert', text: 'OFF THE WALL — REVERT AS YOU LAND' },
    // #3941 slice 39 — the held-steer ask, named. Slice 38 grew the ground
    // ladder (steer completes the 180, holding rides 360/540/720) but nobody
    // taught it: the chip says it in the manual's own vocabulary — steer
    // commits, the hold grows it, `360!` is what the HUD will answer.
    { id: 'manspin', text: 'IN A MANUAL, STEER + HOLD — 360!' },
    // #3941 slice 45 — TEACH THE FLIP. Slice 43 gave the board its catch and
    // its double, and recorded the honest gap: the coach had no flip beat. Two
    // gates, one per commit: the single names itself at the start of an air
    // where a FULL rotation still reaches its catch (`flipAsk` — the sim's own
    // projected-landing window), the double while the hold is alive and a FULL
    // second turn still fits (`dflipAsk`). The chip dying mid-hold is the
    // release lesson: the air can no longer pay 720 (slice 43's all-or-nothing
    // law). Live-only like revert and manspin — the attract never asks twice.
    { id: 'flip', text: 'TAP B IN AIR TO FLIP' },
    { id: 'dflip', text: 'HOLD B IN AIR — DOUBLE FLIP' },
    // #3941 slice 132 — TEACH THE RUNG, in the shout's own vocabulary. Slice 39's
    // manspin names the ask; once a rung is rung, the CLIMB is the lesson: every
    // held half-turn adds a rung the chip prints live (slice 38) and the bank
    // shouts (slices 127–131). The gate mirrors the sim's extend law (hold alive,
    // target under the 720 cap) narrowed to the climb — a rung already banked-able
    // (|target| ≥ 360) — so the chip stands exactly while the held steer still
    // buys a rung and dies at the ceiling where the ask goes dead (read = commit:
    // no chip outlives the law it names). Slice 131 gave it a plate (v11 rides
    // the move); slice 133 taught the plate — the RUNG loop is the rung's demo
    // loop now (LOOP_EXTRA 11). It still never asks twice, and still no card
    // word: the climb stays a chip.
    { id: 'rung', text: 'IN A MANUAL, HOLD — CLIMB 720!' },
    // #3941 slice 153 — TEACH THE CASH-OUT. Slice 150 gave the park its dare
    // economy and slice 151 its simmer, but nobody taught the purse: a
    // first-time PLAYER grinds hot, sees the tell, and never learns the peak
    // is CASH waiting on a clean landing (slice 152 fixed it for the bot's
    // hunt only). The gate reads the wire's own pending number — st.dare > 0
    // means a clean landing RIGHT NOW pays (read = commit: the chip speaks
    // exactly while the money is pending, and the landing settles both).
    // Live-only like revert and the flip family: no card word, no demo loop —
    // the plaza never arms a dare, so no attract loop can honestly ride it.
    { id: 'dare', text: 'A HOT RAIL — LAND CLEAN, CASH OUT' },
    // #5517 slice-153 backlog — TEACH THE BITE: the tell's quiet rise, before
    // the cash arms. Slice 153 taught the purse but the chip stood silent until
    // the tell crossed TELL_WARN: the first hot ride named the money, never the
    // danger that precedes it. This beat names the STEEL, not the payout — the
    // sentence IS the law (high lips bite), so read = commit stays honest where
    // an earlier cash-mention would over-promise. The text trims the issue's
    // quote ("RIDE IT CLEAN", 36 chars) to the ≤34 phone-brief cap the roster
    // law pins. Live-only like dare: the plaza pays 1.000× and never speaks a
    // tell, so no loop can honestly demo it.
    { id: 'bite', text: 'A HOT RAIL CAN BITE — RIDE CLEAN' },
]

const fin = (v) => Number.isFinite(v)
const rolling = (st) => !st.air && !st.grinding && !st.stall && !st.manual
// #8162 — the ladder's cap rides the wire: index.jsx injects the rig's own
// ladderMax key (applyRig's — THE PIVOT carries 1080, the flat rigs carry
// none). The gates mirror sim.js's ladderCap verbatim (slice-35 constant
// doctrine — the coach imports no sim): a finite ladderMax ABOVE the standard
// raises it; everything else — absent, junk, a lower sig — reads the STANDARD
// 720. A flat rider's gate is byte-identical to the literal it replaces; only
// a raised rig climbs the lesson past the standard ceiling.
const ladderCap = (st) => (fin(st.ladderMax) && st.ladderMax > 720 ? st.ladderMax : 720)

/** Which hint (id) the rider needs this frame, or null. `st` is the visible
 *  state (stateOf, incl. {airT}) and `flags` the demonstrated-beat record
 *  ({pump,ollie,grab,manual,grind,spot,push,plant,manspin,started} — missing means never).
 *  Ordered: pump first — speed is the precondition for the other beats; the
 *  push LAST — strictly additive, it only fills the silent flat crawls where
 *  no other beat's moment is open. */
export function pickHint(st, flags) {
    if (!st || typeof st !== 'object' || st.phase !== 'play') return null
    const f = flags && typeof flags === 'object' ? flags : {}
    if (f.started !== 1) return null          // the card covers the pre-first-run lobby
    const x = st.x, z = st.z, h = st.heading
    if (!f.pump && rolling(st) && fin(st.slope) && st.slope > 0.18) return 'pump'
    if (!f.ollie && rolling(st) && fin(st.speed) && st.speed >= 3
        && fin(x) && fin(z) && x > -6 && x < 13.5 && z > 0 && z < 6.5
        && fin(h) && Math.sin(h) > 0.45) return 'ollie'
    if (!f.grab && st.air && fin(st.airT) && st.airT > 0.12) return 'grab'
    // #4080 item 4 — the manual, taught at the two honest moments: falling
    // toward a landing (the grab beat keeps the earlier part of the air), and
    // through `st.manualT` — the sim's own landing-grace counter, the exact
    // window a press still turns into a manual (read = commit, #3233). When
    // the window shuts the gate shuts: the beat rearms on the next descent
    // rather than nagging a rider who missed it.
    if (!f.manual && ((st.air && fin(st.vy) && st.vy < -0.6)
        || (!st.air && !st.grinding && !st.stall && !st.manual && fin(st.manualT) && st.manualT > 0))) return 'manual'
    // #4080 item 3 — the rail under the board is the moment for the lip grab;
    // the gate is purely the visible latch (the sim emits `grind:start` on it).
    // #3941 slice 24 — the SPOT LINE taught at its own gate: the sim's visible
    // arm (the same flag the payout reads, read = commit). It sits ABOVE the
    // grind gate on purpose: a spot rail is more than a rail, and while it is
    // armed the sentence is the lesson. Non-spot rails never arm it, so the
    // FEEBLE GRIND card keeps those moments.
    if (!f.spot && st.spotArmed) return 'spot'
    if (!f.grind && st.grinding) return 'grind'
    // #3941 slice 35 — the plant taught at its own moment: mid-climb on a
    // STEEP wall. The gate mirrors the sim's verb verbatim (grounded, off
    // manual, slope ≥ 0.70, speed ≥ 3 — the exact press the sim converts), so
    // the chip never promises a pop the board won't give (read = commit).
    // Placed last, slice-30 doctrine: no beat that already had a chip loses
    // one. The wall moments belong to nobody else — the pump beat speaks until
    // demonstrated; after that the steep climb is the plant's to name.
    if (!f.plant && rolling(st) && fin(st.slope) && st.slope >= 0.70
        && fin(st.speed) && st.speed >= 3) return 'plant'
    // #3941 slice 43 (#4291) — the revert taught at the two honest moments of
    // the combo it names. CLIMB: slice-35's own gate (the exact press the sim
    // converts) with the plant already earned — the first steep wall still
    // teaches PLANT; every wall after it teaches the glue. ARC: the board is
    // committed to a plant (`airPlant`, the wire mirror of the sim's ride
    // flag), and slice 42 made that roll-off pay REVERT on the landing by
    // construction — read = commit in the other direction: the chip names the
    // verb while the ride that pays it is already flying. Earned-quiet as
    // ever: the paid `revert` event retires the beat (cabinet wire). The id
    // stays out of DEMO_BASE/LOOP_EXTRA/DEMO_BEATS (slice-13 honesty — and
    // slice-39 doctrine: a live-only beat never signs the card).
    const revClimb = f.plant === 1 && rolling(st) && fin(st.slope) && st.slope >= 0.70
        && fin(st.speed) && st.speed >= 3
    const revArc = st.air && st.airPlant === true
    if (!f.revert && (revClimb || revArc)) return 'revert'
    // #3941 slice 39 — the held-steer ask, taught at its two honest windows
    // (slice 14's twin-gate shape): ARM = the manual is uncommitted and still
    // inside the steer-capture window (t < 0.6 s — a press here still commits
    // the spin), and LIVE = the committed hold still buys the next half-turn
    // (steer held continuously toward the spin, target under the ladder's cap
    // — the RIG's own ceiling: #8162 reads ladderCap's junk-safe mirror of
    // the standard 720, slice-35 constant doctrine).
    // Read = commit: the chip is up exactly while the named ask moves the
    // board; at the cap, on a released steer or after the arm shuts, the ask
    // is dead and the gate shuts with it (no over-promise). Placed LAST,
    // slice-30 doctrine — the live manual is a moment no older beat owns.
    if (!f.manspin && st.manual && (st.manualArm === true
        || (st.manualHold === true && fin(st.manualTarget) && Math.abs(st.manualTarget) < ladderCap(st)))) return 'manspin'
    // #3941 slice 132 — TEACH THE RUNG: once one rung is rung and the hold is
    // alive, the ladder still has rungs to buy. The gate mirrors sim.js's extend
    // law verbatim (hold && |target| under the cap) narrowed to the CLIMB
    // (|target| ≥ 360 — the arm and the first half-turn stay manspin's, slice 39
    // keeps its seat above). #8162 — the cap is the RIG's: the sim's own extend
    // law reads ladderCap(s.rig), so the gate reads the same ceiling through
    // the wire's ladderMax key — under THE PIVOT the lesson climbs past the
    // standard 720; a flat rider's gate is byte-identical. Read = commit at both
    // ends: the chip opens the tick a held steer still buys the next half-turn,
    // and closes the tick the ask dies (released, reversed, or the ceiling the
    // rig rides). Placed directly behind manspin — the ask is taught first, the
    // climb inherits it.
    if (!f.rung && st.manual && st.manualHold === true && fin(st.manualTarget)
        && Math.abs(st.manualTarget) >= 360 && Math.abs(st.manualTarget) < ladderCap(st)) return 'rung'
    // #3941 slice 45 — TEACH THE FLIP at its two honest windows: the gates
    // read the sim's own ask flags, which sit at the CATCH threshold while
    // the pay margins ride below them (read = commit — the teach never
    // exceeds the law). Placed LAST, slice-30 doctrine: early air belongs to
    // the grab beat until it's earned, falling air to the manual beat; the
    // open face of a big air is the flip's to name.
    if (!f.flip && st.flipAsk === true) return 'flip'
    if (!f.dflip && st.dflipAsk === true) return 'dflip'
    // #5517 slice-153 backlog — TEACH THE BITE: the tell's QUIET RISE, before
    // the cash arms. Slice 153's dare gate reads the wire's pending number, so
    // the chip only spoke once the tell crossed TELL_WARN — a rider who does
    // not know the tell exists got no foreshadow while the meter climbed. This
    // gate names the STEEL, not the money (read = commit: the sentence names
    // the law — high lips bite — never the payout). It reads the sim's own live
    // channels: on steel (grind or stall — the same pair riskTell speaks), the
    // tell live (riskTell > 0 — non-zero only where the lip is expensive; the
    // plaza pays 1.000× and its tell stays byte-exact 0), and the purse still
    // empty (dare === 0). Placed directly ahead of the dare gate: the two
    // windows are mutually exclusive by construction (dare === 0 vs > 0), so
    // the bite hands the chip to the dare the tick the tell arms — and behind
    // every older beat, slice-30 doctrine: no beat that already had a chip
    // loses one. Earned-quiet on the PAID dare byte (cabinet wire: one lesson,
    // two names); an unpaid death leaves it unburned — the next hot ride
    // re-arms. Live-only: the plaza never arms, so no loop can demo it.
    if (!f.bite && (st.grinding || st.stall) && fin(st.riskTell) && st.riskTell > 0
        && fin(st.dare) && st.dare === 0) return 'bite'
    // #3941 slice 153 — TEACH THE CASH-OUT: the wire's own pending number is
    // the gate (st.dare > 0 — stateOf speaks the cash a clean landing pays
    // RIGHT NOW: peak × DARE_GAIN + the simmer so far). Read = commit at both
    // ends: the chip opens the tick the money arms (the tell crosses TELL_WARN)
    // and closes the tick the landing settles it — paid, slammed or kitted,
    // the purse empties and the gate shuts with it. Placed at the tail (behind
    // the bite, #5517 — the quiet rise hands the chip over the tick the money
    // arms), slice-30 doctrine: no beat that already had a chip loses one —
    // the dare holds the air the flip family named (the pending cash outlives
    // the exit that retires riskTell), and every earlier corridor keeps its
    // seat. Earned-
    // quiet on the PAID byte (cabinet wire: `dare:` retires the beat); an
    // unpaid death (slam, kit save) leaves it unburned — the next hot ride
    // re-arms. Live-only: the plaza never arms, so no loop can demo it.
    if (!f.dare && fin(st.dare) && st.dare > 0) return 'dare'
    // #3941 slice 30 — the push taught at its own moment: the flat roll.
    // #8520 fold re-ground, twice over: the gate used to mirror the planner's
    // stall press (speed < 5), but the 6.5 cruise floor lifted every flat tick
    // above it — the "stalled flat" moment the chip named stopped existing,
    // and the gate went dead (the chip never showed PUSH again; the drive
    // check caught it at lit.push=0). The VERB survived the fold: the sim
    // still grants the kick on every grounded flat below PUSH_CAP 11 (#7800),
    // so 6.5 → 11 is real speed the player buys. The gate now mirrors the
    // sim's own cap — the same window the cabinet's demoMark reads — and
    // read = commit holds at equality: the chip promises the kick exactly
    // where the board grants it, never wider. And it MOVES: slice-30's own
    // doctrine ("placed last, no beat that already had a chip loses one") was
    // written while the gate was the roster's seventh — a live gate at that
    // seat steals the later beats' flat moments (the dare cash-out, measured:
    // a hot flat roll named PUSH instead of the money). Last means last: the
    // push names the flat roll only in the moments nobody else claimed.
    if (!f.push && rolling(st) && fin(st.slope) && Math.abs(st.slope) < 0.18
        && fin(st.speed) && st.speed < 11) return 'push'
    return null
}

// ── #8364 — MOMENT-AWARE TEACHING (the phone-controls slice) ─────────────
// Jon on his iPhone: "it's not clear what buttons are what tricks." Two
// fixes live here, both pure (the cabinet owns the timers, the store and
// the chip; the sim never hears about any of this):
//
// chipText(id, st) — the LIVE chip's sentence. HINTS.text stays the beat's
// card voice untouched (the demo loops, the tally and grindcheck read it
// verbatim); the chip itself names the button the way the pad face shows
// it RIGHT NOW — the #8296 situation verbs ride the same words — at the
// moment it applies. ≤34 chars, the phone-brief cap the roster law pins.
// Total over junk: an unknown id reads the first card word (the render's
// own fallback), an unreadable state reads the beat's base text.
//
// padVerbsFor(st) — the face verbs for the visible moment, or null when
// the registry declaration already says it (the slope/pump rest faces):
// air rides GRAB + FLIP/DOUBLE (MANUAL through the fall window, the flip
// faces only while their asks live), the rail GRIND, the landing grace
// MANUAL, the steep wall PLANT, the flat crawl PUSH. The cabinet publishes
// it on change (setPadVerbs dedupes); VirtualControls swaps the faces
// without a re-render cascade through the game tree.

// The phone-brief cap — the roster law's ≤34 (slice-154's bite trimmed to
// it; every chipText output obeys the same law).
export const CHIP_CAP = 34

export function chipText(id, st) {
    const h = HINTS.find((x) => x.id === id)
    if (!h) return HINTS[0].text   // the render's own fallback, pinned here
    const ok = st && typeof st === 'object'
    // The manual's two honest moments, in the grace's own words: falling
    // toward a landing vs the sim's own press-still-pays window.
    if (h.id === 'manual' && ok) {
        if (st.air && Number.isFinite(st.vy) && st.vy < -0.6) return 'TAP MANUAL AS YOU LAND'
        if (!st.air && !st.grinding && !st.stall && !st.manual
            && Number.isFinite(st.manualT) && st.manualT > 0) return 'TAP MANUAL NOW'
        return h.text
    }
    // The revert's arc moment: the plant ride is already flying — the
    // lesson is the landing, not the wall.
    if (h.id === 'revert' && ok && st.air && st.airPlant === true) return 'REVERT AS YOU LAND'
    // The flip family names the button the face shows, at the ask's own
    // window: the single while a full turn still catches, the double while
    // the hold is alive and a second turn still fits.
    if (h.id === 'flip') return 'TAP FLIP — CATCH IT'
    if (h.id === 'dflip') return 'HOLD — DOUBLE FLIP'
    if (!ok) return h.text
    switch (h.id) {
        case 'pump': return Number.isFinite(st.slope) && st.slope > 0.18 ? 'HOLD PUMP — BUILD SPEED' : h.text
        case 'ollie': return 'TAP OLLIE — FLY THE GAP'
        case 'grab': return 'HOLD GRAB — REACH PAYS'
        case 'grind': return 'HOLD GRIND — STEADY THE METER'
        case 'spot': return 'CLEAN LANDING — SPOT +600'
        case 'push': return 'HOLD PUSH — GET ROLLING'
        case 'plant': return 'TAP PLANT — BIG AIR'
        default: return h.text   // manspin/rung/dare/bite: no button ask to rename
    }
}

export function padVerbsFor(st) {
    if (!st || typeof st !== 'object') return null
    // Air first — the air verbs own the face while the board flies.
    if (st.air) {
        // The manual's fall window — chipText's own window 1 (falling toward
        // a landing, `vy < -0.6`): the face speaks the landing verb as the
        // board drops, so the chip and the face never disagree about the
        // moment. The flip family stays honest — FLIP/DOUBLE only while its
        // ask lives; a dead ask's B face falls back to the registry word
        // instead of freezing on the lesson that just ended (#8728: the
        // judged probe showed 79 samples of GRAB/FLIP through the fall).
        if (Number.isFinite(st.vy) && st.vy < -0.6) {
            if (st.dflipAsk === true) return { a: 'MANUAL', b: 'DOUBLE' }
            if (st.flipAsk === true) return { a: 'MANUAL', b: 'FLIP' }
            return { a: 'MANUAL' }
        }
        return { a: 'GRAB', b: st.dflipAsk === true ? 'DOUBLE' : 'FLIP' }
    }
    if (st.grinding) return { b: 'GRIND' }
    if (!st.stall && !st.manual && Number.isFinite(st.manualT) && st.manualT > 0) return { a: 'MANUAL' }
    const grounded = !st.air && !st.grinding && !st.stall && !st.manual
    // The steep wall (the plant's own gate) before the slope/pump rest.
    if (grounded && Number.isFinite(st.slope) && st.slope >= 0.70
        && Number.isFinite(st.speed) && st.speed >= 3) return { a: 'PLANT' }
    // The stalled flat crawl — the push's own gate.
    if (grounded && Number.isFinite(st.slope) && Math.abs(st.slope) < 0.18
        && Number.isFinite(st.speed) && st.speed < 5) return { b: 'PUSH' }
    return null   // the slope/pump moment and everything else: the registry faces already say it
}

/** Immutably mark a beat as demonstrated; returns the new flags object. */
export function eatBeat(flags, id) {
    const f = flags && typeof flags === 'object' ? { ...flags } : {}
    if (HINTS.some((h) => h.id === id)) f[id] = 1
    return f
}

/** The attract-screen flow card shows for visitors who have never dropped in. */
export function wantsCard(flags) {
    return !(flags && typeof flags === 'object' && flags.started === 1)
}

// ── #3941 slice 13: ATTRACT TEACHES ──────────────────────────────────────
// The classic arcade demo grammar (THPS2 era): the attract loop doesn't just
// show off — it teaches. While a first-time visitor watches, the riding bot
// demonstrates the coach beats at the same honest gates live play uses, and the
// card keeps score of what you've seen. Pure, like the rest of this file: the
// cabinet owns the timers, the store and the chip; the sim never hears about
// any of it.

export const DEMO_MIN = 0.5          // seconds a demonstrated beat stays readable

// #4080 item 2 — readable floor PER LESSON TEXT LENGTH. The classics' prompts
// sit ~1 s; one flat 0.5 s made the longest cards (PUMP = SPEED, FEEBLE GRIND
// — the genre-defining verbs, and the longest texts) the hardest to finish
// reading. Glanceable rate on a moving screen ≈ 30 chars/s, clamped so no card
// ever parks itself on screen. HONEST CAP: the air-bound lessons (ollie, grab)
// keep the base floor — their honest moment is an air of ~0.7 s world;
// stretching their chip past the lip would starve the next lesson every loop.
// #6045 slice 216 — MANUAL GRADUATES FROM THE CAP. Slice 16 capped manual with
// the air-bound lessons, but the cap set its floor BELOW its own text's reading
// time (26 chars ≈ 0.87 s at READ_CPS): the earned chip's whole life was the
// ~0.45 s grace window plus a sliver — the drive leg logged MANUAL:0f~0.52 s,
// the only beat the frame sampler never caught, a debt smaller than the words
// it owed. The cap's fear never applied to the tail: the floor LOCK still
// releases the chip at DEMO_MIN for the next lesson, and the sign-off reads
// `seen`, not the floor — a longer tail starves nothing, it only finishes the
// reading. The land-bound closer (cabinet + teachDrive mirror) now holds the
// EARNED chip to demoFloor('manual'), so the lesson lands in one readable sit.
// ollie/grab stay capped: their air is the honest moment and their cards ride
// the air, not a tail.
export const READ_CPS = 30
export const AIR_BOUND = ['ollie', 'grab']
export function demoFloor(id) {
    const h = HINTS.find((x) => x.id === id)
    if (!h || AIR_BOUND.includes(id)) return DEMO_MIN
    return Math.max(DEMO_MIN, Math.min(1.2, h.text.length / READ_CPS))
}

// What each loop can honestly demonstrate (slice 13's honesty law: the chip
// never promises a move the local never rides). The CLASSIC line pumps, pops
// and grabs. The MANUAL showcase loop (v2) additionally rides a real manual
// (#3233), so `manual` joins the lesson there. #4080 slice 15 closes the gap:
// the RAIL loop (v4) rides the plaza rail with a Feeble hold (planner's
// WP_RAIL), so `grind` joins the demonstrable set there — no attract loop
// promises anything its local does not ride. Loop 3 stays out (slice 13's
// no-grab-promise law for the thinking line, unchanged). #3941 slice 24 opens
// the SPOT LINE to loop 5 — the SPOT loop rides the stair rail spot line for
// real (planner's WP_SPOT), so the sentence's own words join the tally there.
// #3941 slice 30: `push` joins the BASE because every loop teaching still runs
// (v0/v2/v4/v5 — teachOn) rides the planner pad, and the planner really kicks
// its stalled flat crawls (slice 29): the word is performed on every taught
// loop from the spawn crawl. Loops 1 and 3 are never taught at all (teachOn),
// so the thinker's occasional long flat under a held pump press never gets a
// chip — teaching stays gated to the loops that kick.
// #3941 slice 133 — TEACH FROM THE PLATE: the RUNG loop (v11) joins teaching.
// Its line rides v2's drain plus the WP legs (pump, pop, grab, push all real)
// AND the ladder itself (slice 131), so `rung` is the one verb only this loop
// can honestly promise: no other loop holds steer through a manual to a paid
// half-turn. Keys 0/1/3 stay undefined (never taught); join-last precedent —
// the key arrives at the end of the object, and v0/v2/v4/v5 lessons stay
// byte-identical.
// #6045 slice 202 — the RUNG loop rides the MANUAL too: the planner gives the
// v2/v11 arm manual's LOOSE gate (bot.cool === 0 — every landing; README
// "v11: manual → ollie → manual", the rung loop banks the MANUAL chip), so
// `manual` joins v11's extra beside `rung`. Slice 133's comment claimed rung's
// exclusivity — true of rung ALONE — but v11 never skipped the manual: the
// owe-mask re-opened it all along and pickDemo's filter (base + extra) was the
// only thing killing it, so the chip never crossed its readable floor inside
// the drive window (manual's other home, v2, arrives past 340 s of rotation).
// Array order is cosmetic — pickDemo filters by inclusion, not position.
export const DEMO_BASE = ['pump', 'ollie', 'grab', 'push']
export const LOOP_EXTRA = { 2: ['manual'], 4: ['grind'], 5: ['spot'], 11: ['manual', 'rung'] }

// Card-tally: every beat the demo set can ever reach, in lesson order — speed
// verbs first (pump the slope, push the flat), then the air, then the rails.
// Honest by construction: each label is a verbatim word of its hint text
// (grindcheck pins it), so the tally never names a move the chip never said.
export const DEMO_BEATS = ['pump', 'push', 'ollie', 'grab', 'manual', 'grind', 'spot']
export const DEMO_LABELS = { pump: 'PUMP', push: 'PUSH', ollie: 'FLY', grab: 'GRAB', manual: 'MANUAL', grind: 'GRIND', spot: 'SPOT' }

/** Pre-first-run twin of pickHint: same corridors, same priority — only the
 *  lobby lock differs (the demo speaks before the player's first line; the
 *  cabinet gates it to first-timers, so `started` is forced open here).
 *  `extra` = the ids THIS attract loop genuinely rides (LOOP_EXTRA); beats
 *  outside the loop's honest set never promise themselves into the chip.
 *  #3941 slice 133 — on a loop that honestly rides `rung`, the climb stands
 *  as manspin's demonstration for the PICK: the rung gate sits below the
 *  manspin gate (slice-132 seat — live, the fresh ask deserves its chip
 *  first), but manspin is live-only, so on the plate that ask can never
 *  speak; the lesson the viewer needs while the board turns 360→720 is the
 *  climb. Forcing manspin here touches no other loop (extra carries rung only
 *  on v11) and no gate's law — pickHint itself is untouched. */
export function pickDemo(st, seen, extra = []) {
    const f = { ...(seen && typeof seen === 'object' ? seen : {}), started: 1 }
    if (extra.includes('rung')) f.manspin = 1
    const id = pickHint(st, f)
    return DEMO_BASE.concat(extra).includes(id) ? id : null
}

/** Every demonstrable beat shown across this visit's loops? Total over junk. */
export function demoDone(seen) {
    const f = seen && typeof seen === 'object' ? seen : {}
    return DEMO_BEATS.every((id) => f[id] === 1)
}

/** Decode the store: only 1s survive, everything else reads as "never".
 *  Additive keys (#4080 slice 14): v1 stores without `manual`/`grind` are
 *  honest stores — those beats simply never demonstrated. */
export function validFlags(raw) {
    if (!raw || typeof raw !== 'object' || raw.v !== 1) return {}
    const out = {}
    for (const k of ['pump', 'ollie', 'grab', 'manual', 'grind', 'spot', 'push', 'plant', 'revert', 'manspin', 'rung', 'flip', 'dflip', 'dare', 'bite', 'started']) if (raw[k] === 1) out[k] = 1
    return out
}
