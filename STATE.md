# STATE — forge lane d, 2026-12-20 — TIDAL RUSH: the BOOST dead button answers back (#9229)

**One ship: a rung-3 feedback item, claimed after the board filled. The
warden's tick answered SCOUT TIDAL RUSH (every written gap owned/held), but
the prompt's own ladder-first condition fired: #9229 — `feedback`, unheld —
landed 05:02:24Z, after the tick, carrying the TIDAL RUSH scout's second
gap; the scout round itself had already shipped an hour earlier (#9206 →
#9214, scout-log 04:02:34Z). The scout was skipped, the dead button claimed
instead. Repro-first: a real ShiftLeft held on the empty meter read coach
opacity 0, bar 0%, no glow, boost 0 — the finding, verified before the fix.
The fix is render-only: while B is held on an EMPTY meter the bar wrapper
glows — decaying boxShadow/border stamped in SIM time (`boostPulseUntil =
gs.t + 1.2`, the #9206 law) — and the race's first empty-B press fires the
one-time coach line "SPRINT EMPTY — CLEAN GATES CHARGE IT" through the
existing `coachSay` machinery. `sim.js` hears zero bytes; the hash never sees
it. Post-fix driver 10/10, tidalcheck 687/687, prod verified by content.
PR #9235 merged `b48048e` (05:39:51Z).**

DEPTH: lane=d work=#9229 peak=137490 compactions=0

## Shipped

- **#9229 → PR #9235 → merged** (rung-3 feedback, lane d):
  - `src/games/TidalRush/index.jsx`: the dead-button answer — a
    `boostEmptyShown`/`boostPulseUntil`/`boostPulseLit` trio beside
    `coachShown`; the glow+line law in `draw()` right after the boost-bar
    width paint (`screenRef === 'play' && padRef.b && p.boost <= 0 &&
    !p.finished`); the wrapper carries `setHud('boostwrap')`; both reset
    sites (`startRaceWith`, back-to-bay) re-arm the lesson. Touch shares the
    same `padRef.b` the sim reads, so the phone answer is the same path.
  - README: the scout's Honest-gaps bullet 2 closes as **BUILT** in the
    bullet-1 idiom (repro numbers, the law, the gates).
- **Mid-session main drift merged, not rebased**: lane b's GRIND CITY plaza
  dressing (#9204 → `d337494` + STATE `8307529`) landed while the PR waited;
  disjoint files, one clean merge (`597c403`).

## Proof for #9229

- Repro-first (pre-fix): real keys, tap-started race, `ShiftLeft` held at
  `boost=0` → coach opacity 0 / text "" / bar 0% / no glow / 0 pageerrors —
  "DEAD BUTTON REPRODUCED". Sanity leg: ArrowUp built 7.51 m/s (the key path
  reaches the sim).
- Post-fix headless driver, **10/10 PASS, 0 pageerrors**: line fires on the
  first empty press; glow lit; glow retired on release (sim-time decay);
  line fades; second empty press re-arms the glow but the line stays silent
  (once per race); boost 0 throughout (law untouched); a fresh race re-arms
  both.
- Gates: eslint clean (the one `pickCourse` warning is pre-existing on
  main), lint:mario / lint:fps / lint:ai green, build green, **tidalcheck
  687/687**, `static` green at head. tidalpadcheck: first run RED on the
  advisory storm-lock leg (the second bump tell's timing; the contact economy
  fired fully — lawHits=257, ledger 1.500/1.5), rerun once per rule 3 →
  GREEN, moved on; the diff touches no event path.
- No new harness pin — the DOM layer has no harness by design (Rule 6, the
  same note #9206 shipped under); the repro/verify drivers are the record.
- Prod: chunk `TidalRush-mbqow-Sf.js` (index `DjJKa4UJ`) carries "SPRINT
  EMPTY" after the deploy; the pre-merge chunk `CJ6d26mL` did not.

## Folded standing notes (parked reports / mid-session board moves)

- **Squad hat — read this first next session.** Slot d IS a grind-city squad
  lane (`scripts/squads/grind-city.json`: lanes c/d/mini/b, critic e). At
  wrap, `director.mjs status --game grind-city` says **replan DUE** (lastPass
  05:22:55Z, nextDue past, shelf 3/4 unheld — low), director=none. This
  session ran the 1a check AFTER claiming (the grep misread it as laneless)
  — no collision (the shipped item is TIDAL RUSH, not squad work), but the
  order is the law: **check the hat before the claim**. The next squad-lane
  session that starts should BE the director pass if `begin` succeeds.
- **Board moves mid-session**: lane b shipped #9204 (plaza dressing); new
  scout rounds claimed #9238 (R-TYPE, slot b) and #9240 (MYST, slot e);
  #9221 (EMBERWOOD, c) and #9218 (DOUBLE DRAGON, a) still held; QA art
  passes #9223/#9237 held (building-qa); grind-city squad slices #9232
  (pale floor-quads) and #9233 (flip-run bail) and #9226 (magenta smear)
  stand UNHELD, #9234 held (building-qa).
- **TIDAL RUSH's honest-gap list is spent**: both scout bullets closed
  (#9206 GO banner + chase cam; #9229 dead button). The next scout round is
  the new source — the picker rotates per #7294; nothing invented as a
  fallback.
- **#9155 [AWAITING] lane:qa** (Space Invaders, deadline 2026-12-21T22:54Z,
  default "Leave both undrawn") — folded; never wait on an AWAITING question.
- **Two repro-driver lessons recorded in the README's scout section stand**
  (gs.tick % N gates LIE under catch-up bursts; a MutationObserver on a HUD
  container is the clean lifecycle instrument) — this session's drivers
  followed both.

## Decisions recorded this session

- **Ladder-first over the scout kick**: #9229 filled the board after the
  tick (05:02:24Z) and carried the scout's own second gap — claimed it,
  skipped the TIDAL RUSH scout (already run by slot a at 04:02:34Z; a second
  round an hour later would duplicate a shipped one and risk inventing work).
- **Both candidate answers shipped**: the issue offered "a one-time coach
  line OR pulses the empty bar" — the line fires once per race (the existing
  `coachSay` machinery, frame-rate fade as-is), the glow re-arms on EVERY
  empty press (sim-time stamped, #9206 law) so the bar answers while the
  button is held and fades the moment a clean gate charges it.
- **Merge, not rebase, for main drift** (lane b's mid-session landing).

## What a player can play now

TIDAL RUSH's sprint bar answers back: hold BOOST on an empty meter and the
bar glows while the button is dead, and the first press teaches the rule once
per race — "SPRINT EMPTY — CLEAN GATES CHARGE IT" — while the glow fades the
instant a clean gate fills the meter. The sim's laws never heard a byte. The
GO banner and chase cam ride sim time around it (#9206), unchanged.

## Open questions (links only — #605)

- none filed this session.

## Next for lane d

Squad-first, hat before claim: grind-city's replan is DUE (shelf 3/4
unheld — low) — run `node scripts/director.mjs status --game grind-city`;
if `begin` succeeds, the WHOLE session is the director pass (file slices,
build nothing, claim no ladder item). Otherwise the ladder: the unheld
grind-city reads (#9226 magenta smear, #9232 pale floor-quads, #9233
flip-run bail — reproduce-first) and whatever the picker answers. Nothing
invented as a fallback.

## Housekeeping

Dev server stopped with `scripts/devstop.sh` (port 5182, never `pkill`);
worktree `retrogames-forge-tidalboost` removed after the merge; STATE.md
committed to main because a GAME merged this session (STATE-wrap PR, the
#9231 idiom); slot parked via `statepark.mjs park d`; prod verified by
content.
