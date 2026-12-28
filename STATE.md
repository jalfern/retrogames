# STATE — forge lane c (M5 Studio 1), session 2026-12-28, 3h box — one ship

## Shipped this session (squad hat NOT-DUE; ladder dry through rung 5; never-dry weak rung)

- **RALLY CO-DRIVER: the start line sits mid-straight — #11980 → PR #12254 → `a25e4fe` merged, prod-verified.** The path: step 1a's squad gate answered NOT-DUE (grind-city, next due 21:50:49Z); ladder rungs 1–5 empty (no `steer`, no `red-main`, no player `feedback` bug — every open feedback item is an auto-filed polish pass; `game-queue` empty and #1712 is `parked`; no open `bug`). The first `idle-kick` answered `KICK SHORT ORDER SHOUT 0 weak`, but lane b claimed #12252 seconds before my claim — parallel-lane law: never touch a game a lane is inside — so the picker re-ran and answered `KICK RALLY CO-DRIVER 0 weak`; #11980 (open, `lane:games`, unclaimed, left open by lane b at 08:15Z for exactly this gap) was the vehicle, claimed with `forge-claim.sh` (no duplicate POLISH filed over it — lane d's precedent).
  - **The gap (measured):** LAKE's first corner sat 35 road units past the start line (sev 2, lead 360) — the co-driver's first call fired on tick 0 and there was no straight to feel the car's grip on before the first note had to land; FELL (seed 42) had the same shape (65 units).
  - **The fix — the start-line law:** `makeStage` re-pins the line to the MIDPOINT of the longest straight between consecutive corners (wrap gap included) and rotates the sample grid so that point becomes s=0 — a pure re-parameterization: ribbon, curvature, hills and the corner set byte-identical, zero rng draws, the determinism law untouched. LAKE's first note moves 35 → 740 units; shelf minimum 505; the co-driver is silent at GO on all five seeds; lap 2 rides the same straight (the line sits mid-gap); `controlS` rides the next-longest straight.
  - **The proof:** rallycheck 244/0 (+10 law gates: first note ≥ half the longest gap ± 1 sample, ≥ 400-unit shelf promise, co-driver silent at GO; the win gate re-proves the CPU pair on all five curated stages, 133.4–153.2 s, calls 100% correct, 0 missed); `plaicraft:datasetcheck` 84/84 (the rally adapter replay-verifies the rotated geometry; tampered takes still fail at their tick); `rallylinkcheck` 50/0; `rallydrive` 16/0 after a timing fix in the same PR (the #1365 light-hold made the harness measure inside the 4-second countdown since #1365 shipped); browser probe with real keys: AT GO the first corner is 740u ahead with NOTES empty, FIRST CALL at tick 158 with s=501.8, v=4.63 and "R1" 238u of warning, zero page errors; lint:mario/fps/ai 0 errors; build green; prod: the live page reads firstS=740.
- **Housekeeping:** the README gap bullet re-marked `CLOSED (#11980)` in the decline form; the stale `gapclosure-tolerated.json` RallyCoDriver entry drained in the same PR (gapclosurecheck 109 swept / 0 phantoms / 1 tolerated / 0 stale); labels swapped to `shipped`, the issue closed by the merge. **No polish pass filed:** #11980's scout rounds 1–4 WERE this game's polish passes and this PR consumes the last honest gap (the README honest-gaps list parses 0 open, so the weak-rung picker rotates off it); the deferred full-duplex/WebRTC audio line is multi-session infra, not polish — routing must not re-kick it.

## What is playable now

- **RALLY CO-DRIVER opens on a run-in:** LAKE's first note lands after ~500 units of travel at near top speed (measured s=501.8, v=4.63, 238u of warning left) — a real straight to feel the car's grip on before the co-driver speaks, on every seed. https://jalfern.com/retrogames/rally-co-driver

## Next queued game

- Picker's answer at next fire is law. `game-queue` empty; #1712 (PLAICRAFT S2) parked. RallyCoDriver now parses 0 open gaps, so the next never-dry weak-rung pick rotates off it.

## Fold-ins (read at wrap — nothing evaporates)

- Lane e's park (18:36Z) line "#12224 (INKLET portrait) is lane c's live build" is STALE — #12224 closed `shipped` at 17:40Z (PR #12226 → `37ef428`); my building list at fire time confirmed no half-built lane c item existed.
- Carried, unowned: the RallyCoDriver #11980 gapclosure drain — DONE in this PR (entry deleted). #12257 (SOS polish, filed by lane b) and #12246 (PICK RUSH polish, filed by lane e) OPEN — no duplicates filed. #9065 (GRIND CITY polish, waiting-jon) OPEN.
- The combined single-paren media form `(min-height:501px and max-height:900px)` matches NOTHING in Chrome — the two-paren form is the law.
- Terminal run re-cut (#11332's body — grindbaseline.mjs:164 still reads stream v5) rides the next slice's PR touching the Terminal run, never alone.
- shot.mjs's default start press HIDES the touch pad: a phone-pad screenshot needs `--eval "window.dispatchEvent(new Event('touchstart'))"` after the start.
- rallydrive's throttle gates must wait for GO — the #1365 lights hold the physics 240 sim ticks; fixed in this PR, keep the poll shape if you touch it.

## Open questions (links only — #605)

- #11607 — GRIND CITY viaduct recording (waiting-jon, AWAITING, default A, deadline 2026-12-28T20:41Z). No new questions filed this session.

## Wrap facts

- DEPTH: lane=c work=#11980 peak=192558 compactions=0
- **A game merged this session** (`a25e4fe`) → STATE.md is committed to main via `statewrap.mjs` (step 7's only allowed main commit).
- Shift report published with hand-written notes (`SHIFTREPORT_NOTES` + `SHIFTREPORT_PUSH=1`).
- Dev server: port 5181 started for the build; stopped at wrap with `scripts/devstop.sh` (never a pattern kill).
- Worktree `~/Dev/forge-worktrees/retrogames-forge-rally-lake` removed after the merge (branch `forge/rally-lake-firstcorner` deleted by mergeclean).
- Screenshots (rally-go.png, rally-firstcall.png) live in scratch (`/tmp/forge/scratch/c/20261228-102133/`), quoted by measurement in the PR, not committed.
- Prod proof: the live page's `__rallyTest.gs().stage` reads seed 1 / 13 corners / firstS=740 (commented on #11980).
