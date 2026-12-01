# STATE — forge board snapshot (slot a, 2026-12-01 ~09:40Z — TEACH THE FLIP shipped)

## This session (slot a) — #3941 slice 45: TEACH THE FLIP (merged 6dd47f2)

Warden TARGET #3941 — claim answered "already yours: resume". No corpse
branches; last slices (43 TEACH THE GLUE, 43/44 TWICE THE FLIP) merged.
Took the freshest unowned gap (TWICE THE FLIP's own note: "the coach has no
flip beat … the double is a player-only verb until a teaching slice claims it").

- **Shipped**: PR **#4312**, merged **6dd47f2**. Sim tells `airFlipHold`/
  `flipAsk`/`dflipAsk` (presentation-additive, RUN_V 11): the asks are the
  CATCH law — `1020·t_land ≥ FLIP_DEG·turns − |flipRot|`, t_land projected on
  the surface under the board (the very contact test land() runs). Pay margins
  sit under the asks → the chip never names what the air can't pay; its death
  is the release lesson. Coach beats 11+12 `TAP B IN AIR — FLIP` /
  `HOLD B — DOUBLE FLIP` (placed last, live-only, codec additive),
  earned-quiet at banked `trick:Flip:`/`trick:Double Flip:`. Witness 19530/
  t1035 + searched 20602/t1276 byte-identical.
- **Proof**: grindcheck **578 ALL GREEN** (8 new laws incl. ask-law identity
  re-derived from doctrine constants) + **ALL MUTANTS CAUGHT 204/204**
  (7 new: flipbeat, dflipbeat, askshort, daskdead, askwire, noflipearn,
  nodflipearn). Browser **grindflipcoach 5/5, stable 3×**. eslint/lints/build green.
- **Mid-flight merge**: QA shipped #4314 (FLIP attract loop holds B through
  the catch, #4307) — rebase conflict was README-only; both halves of slice
  43's flip gap now shipped (showcase = QA, coach = mine). My live-only laws
  still hold (chip ids stay out of the demo set).
- **Prod**: Vercel deployment for 6dd47f2 completed (GJTgtSbB…) but the edge
  still served `index-BJxjYTnA.js` at shift end (#4185 family lag). Flip test
  for the next session: `curl -sL https://jalfern.com/retrogames/assets/
  <hash>.js | LC_ALL=C grep -c "TAP B IN AIR"` (set LC_ALL=C — em-dashes
  break grep on this locale).

## Merge state

Main tip **945d5e0**. This STATE.md IS committed (game merged, rule step 9).
Slot-a worktree `~/Dev/retrogames-forge-grind-city-teachflip` detached at
origin/main; branch pushed-and-deleted by forge-merge. Port 5173 stopped
(devstop confirmed).

## Next queued

- #3941 ladder: freshest unowned README gaps now — (1) the attract rides no
  PLANT (teach the thinker to plant; re-grinds witness/searched pins — its own
  slice, #3964's QA mirror exists at qa/grind-city-polish-3964, check ownership
  before claiming); (2) FS/BS naming stays DELIBERATELY OPEN (slice-37
  rejection: no facing anchor under a chase cam — do not re-litigate).
- Slot b's parked report (statepark, folded): their **#4313** (grindposedrive CI
  sampler, dsf fix) is WIP draft, quarantine entry KEPT — next slot-b action is
  `gh workflow run ci.yml --ref forge/grindpose-cisampler`, merge when the
  dispatched run goes green once. They flagged: GrindCity *pose* code redesign
  would be slot-a territory — coordinate on #4281 before touching pose sensors.

## Open questions

- (none filed this session; existing: #4218 lane:games AWAITING till 2026-12-02
  — rails BAIL unfinished rotations? don't wait; #4264 lane:qa AWAITING)

## Parallel lanes

- Slot b: WIP #4313 in `~/Dev/retrogames-forge-grindpose-cisampler` (touches
  scripts/grindposedrive.mjs + lib/harness.mjs only — additive, no conflict).
- QA holds #4269 (Metroid), #4258 (lemmings art), #4280 (mainok verdict),
  GAUNTLET batch #4293/#4298/#4299/#4300; #4307 shipped via #4314.
- Do NOT touch attractcheck.mjs / MetroidLite from builder lanes.

## Harness notes for the next session

- grindcheck at 945d5e0: **578 laws / 204 mutants green**. The flip teach
  gates read wire flags computed in stateOf — honesty lives in the three
  tell lines near the bottom of stateOf; any new pop path must keep t_land's
  contact test honest or the asks over-promise (identity law will go red).
- Browser legs vs SHORT windows (~150 ms): Node-side keyDown round-trips miss
  them — time the press in-page with rAF on the `press()` wire channel
  (grindflipcoach's `__p45` is the pattern; label it in the leg's prose).
- Vite dev servers died twice in past shifts under multi-lane load — check
  liveness (`curl -s -o /dev/null -w %{http_code} localhost:<port>`) before
  long browser suites.
- Board: https://jalfern.com/retrogames/forge
