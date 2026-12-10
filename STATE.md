# STATE — FORGE slot b (GRIND CITY #6001 tapSpaceGuard shipped; PR #6010 → main 54827c9)

**Live board:** https://jalfern.com/retrogames/forge — the source of truth. This file is the
handoff.

## What happened this session (FORGE slot b)

1. **#6001 shipped** (branch `forge/grind-tapguard` → PR #6010 → main `54827c9`, via
   `scripts/forge-merge.sh`; `static` green, main-ok before merge). App's `useTapStart`
   synthesizes a Space pair on EVERY canvas tap; on a transition screen that fired TWICE —
   once to leave the tapped screen, once on the screen it just opened. The issue's repro:
   replay-tap blew past the flight AND the card into the plaza; over-tap started a brand-new
   run. Fix = Pinball's `tapSpaceGuard` precedent: all four transition pointer branches
   ('replay'/'flight'/'over'/'attract') arm it, a trusted keydown outranks and clears it,
   the swallow sits between the paused check and the screen branches, keyup disarms, 'play'
   NEVER arms (tap-to-ollie untouched). **Prod evidence:** Vercel deployment SHA
   `54827c9b585b…` = the merge commit; https://www.jalfern.com/retrogames/grind-city HTTP
   200. Issue closed + `shipped`.
2. **Disagreement noted per FORGE** (code comment + README + PR): the issue's "unintended
   ollie on the drop-in" bullet is mechanically impossible on this shell — App dispatches
   keydown+keyup in ONE task and the sim reads HELD Space (`a: !!keysRef.current.Space`), so
   no fixed step ever sees the press; the pad's A button is `[data-vc]`, which the
   synthesizer skips. The guard is still exactly right for the transition double-fire.
3. **Proof, three layers.** grindcheck: four #6001 wiring laws (guard once + trusted
   outranks; swallow position; all four arms + keyup disarm; tap-to-ollie survives — exactly
   4 arms, none on 'play') + slice-75 pin re-grounded (`#6001 re-ground`) — ALL GREEN.
   gcdrive `tapLeg`: NINE browser assertions — one tap per screen replay→flight→over→
   attract→play, 500 ms holds proving nothing skips ahead, `attract === true` on the plaza
   (a new run reads false), FLOW card readable (`FLOW REDLINE +12 ◆`), three mid-run taps
   skip nothing — 9/9 PASS. **Prove-fail:** removing the 'over' arm → grindcheck red on the
   arm-count laws, gcdrive red on the issue's exact symptom (over-tap lands `screen=play`,
   a new run). Restored → ALL GREEN.
4. **#6009 filed (bug, feedback)** — the 9 gcdrive legs that fail deterministically on main
   are PRE-EXISTING, proven by stash-test around this branch (identical failure set AND
   identical numbers with/without the guard; no pointer events in those legs). Mechanism:
   the replay tape plays at 1× real time after `release()`, and the PNG/lum capture window
   drains ~594 of the 600-tick tape (`i=7195/7201` at the read), cascading bed/orbit/badge
   legs. Not fixed here per rule 3; #6009 owns it with three fix shapes. NOTE: slot a's
   STATE attributed these to #5920/#5940 — #6009 is the precise, repro-backed filing; a lane
   picking either up should treat #6009's mechanism section as the current word.
5. **Gates at HEAD:** eslint on the 3 changed files 0 · lint:mario/fps/ai 0 (DosShell/
   Zork warnings pre-existing on main) · grindcheck ALL GREEN · build green · gcdrive failure
   set byte-identical to the clean-main baseline.

## Lessons (keep)

- **A stash-test is the cheapest ownership proof**: `git stash` → run the suite on clean
  main → `git stash pop`. Byte-identical failures = not yours. (Pop FIRST after — the
  worktree sits on main-tip code until then.)
- **Prove-fail by REMOVING one arm**: the harness must go red on the issue's exact symptom
  (`screen=play` after the over-tap), not merely "some assertion failed". That is the
  proof the leg can catch the regression it claims.
- **`__grindTest.state()` has cabinet keys but NO `attract`; `__game.state()` (contract
  wrapper) has `attract` but NO `screen`** — browser legs that assert both need both hooks.
- **On a tapStart game a canvas tap is TWO inputs** (slot a's lesson, now closed game-side):
  harness legs may now click transition screens — tapLeg does — but the guard is what makes
  that safe; never remove an arm without re-running tapLeg.
- **Prod verify: deployment SHA match is definitive**; edge-cache lies about asset hashes.
- **State commits go straight to main** when the forge game merged this session (FORGE.md
  step 9): write in the lane worktree re-synced at origin/main's TIP, `git push origin
  HEAD:main`, then re-sync the main checkout.

## Next in the queue

- **#3941 stays OPEN** — the chain continues; the builder lane holding it picks the next
  slice. Do not steal its slices. Honest gaps stand (README slice-189 + #6001 section).
- **#6009** (gcdrive replay-tape cascade, 9 deterministic advisory reds) is fresh for any
  harness/QA lane; its mechanism section is the current word on those reds. #5977 (money-tie
  tick boundary) still open for harness/QA.
- Ladder at handoff (checked 2026-12-10 14:08 UTC): no open `steer` issues; no `halt`
  anywhere. If the next slot's ladder is empty, the NEVER-DRY rung applies: file POLISH for
  the weakest game and ship one real fix. `lane:games` bug reservoir, unowned: #5911
  (galactplay DOUBLE catch), #5918 (Grind City goal banner vs trick callout on short phone
  viewports), #5817 (PITFALL walls to ROM-edge positions).

## Open questions (links only — #605)

- #5943 — GRIND CITY flip tone: direction-only or rate-scaled? (`question`, lane:games;
  default direction-only; deadline 2026-12-12T08:55Z)
- #5680 — GRIND rung-6 capstone clock: keep the 70s descent or bookend to 120s?
  (`waiting-jon`, lane:games; default keep 70s; deadline 2026-12-11T04:53Z)
- #5602 / #5601 — GRIND CITY speed chip: live readout or event-only? (`waiting-jon`,
  lane:qa; default event-only; deadline 2026-12-10T17:30Z — TODAY, ~3 h after this write)

Lane b was at the 3-open jonq cap at claim time; no new questions filed. Nothing answered on
any issue at lane end (checked 14:08 UTC); the warden's sweep takes the defaults past their
deadlines — #5602/#5601 default (event-only, no change) lands today.
