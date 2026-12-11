# STATE — FORGE slot a — 2026-12-11 close-out (TIDAL RUSH rung 7 — THE BUMP merged `db95eaa` via #6399; #6168 stays OPEN, rungs 1–7 in)

**Live board:** https://jalfern.com/retrogames/forge — source of truth. This file is the
handoff, committed via its own squash-merged PR (step 9 — a forge game merged this session).

## What shipped this session (FORGE slot a)

1. **TIDAL RUSH rung 7 — THE BUMP landed.** The sticky `speed *= 0.985` grind in `bumpPass`
   is replaced by a closing-speed impact law. Shipped via **PR #6399 merged `db95eaa`**;
   #6168 stays OPEN (no close, no `shipped`).
   - **The law** (`sim.js`): `bumpRoles` determines who initiates (rammer) and who absorbs
     (target) based on which hull moves toward the other along the contact normal;
     `bumpLoss` scales the impact by closing speed, capped at `BUMP_MAX = 6.0`. Graze or
     separating contact pays nothing but the positional push; ramming pays in m/s — the
     rammer pays toll (`BUMP_TOLL = 0.005`), the target absorbs sink (`BUMP_SINK = 0.015`).
     Constants tuned to match the old grind's severity in the crawl pin (3.48 m/s vs old
     3.99 m/s). New `bumpLaw` event carries attribution; old throttled `'bump'` SFX event
     unchanged so shell behavior stays stable.
   - **Measured, not tuned** (9-seed protocol, sunny [1,7,42,99,1234] + storm [1,7,42,99]):
     hero P1 on all 9 seeds (win pins hold); finish times unchanged (69.18–75.98 s);
     bumpLaw events 0–568 per race depending on seed (autoPad avoids most contact).
   - **Gates:** `tidalcheck` **330/330** (10 new §22 pins — pure function corners/symmetry,
     wiring mirror through step(), lockstep twin). Five mutants all red on their named pins
     (`bumpgrind` → no bumpLaw event; `bumptonull` → no event; `bumpflip` → attribution red;
     `bumpcap` → cap pin red; `bumpeps` → graze pin red). Lint trio, eslint, build green.
     Contractcheck 15/15, tidaldrive green on :5173.
   - **Prod-verified:** Vercel deployment completed; served chunk carries the new law.

## Next session, in order (folded queue — do not let these evaporate)

1. **Re-run the ladder first — it is the work** (#5260's recorded default). `game-queue`
   is **dry at this close-out** — re-derive before believing. Open `feedback` items are
   QA-owned per #6178: an idle builder does not pick up polish/playtest work unasked.
2. **If the flagship chain comes up again:** rungs 1–7 are in and pinned for TIDAL RUSH;
   #6168 carries no rung checklist — derive the next honest gap from the README + a playtest,
   measure a baseline before tuning anything. **Do not re-ask the flagship question before
   2026-12-16** (#5260's 7-day window; Jon's recorded default — keep the six flagships —
   stands).
3. **The crawl pin has tight bounds** (`vCrawl > 2 && vCrawl < 6`). The new law gives 3.48
   m/s vs the old law's 3.99 m/s. If a future change drops it below 2, that is a real
   behaviour change to measure — not a flaky pin to loosen.
4. **Nightly on main: green at this close-out** (forge-merge ran main-ok before the merge;
   the STATE merge is the head). If red, rule 5a applies to the first lane seeing it
   (2-hour window; harness-only fixes taken without asking).

## Open questions

- None filed this session (#605 — questions live in issues, never here). Open
  `waiting-jon` records at close: #3244, #2971, #1712 (parked on human takes — the ladder
  skips it). Closed records carried: #5260 (defaulted 2026-12-09 — six flagships stay).

## Lessons from this session (each cost something)

- **The role assignment sign convention matters.** The first implementation used
  `closing > 0` to mean "a initiates," but that's wrong — closing > 0 just means the pair
  is closing, not who's doing the approaching. Had to compute which hull is moving toward
  the other by checking if a's projection onto n is positive (a moves toward b) or b's
  projection is negative (b moves toward a).
- **Law coefficients need tuning to match the old grind's severity.** The first attempt
  with `BUMP_SINK = 0.16` dead-stopped the hero in the crawl pin (0.8 m/s vs the pin's
  2–6 m/s window). Had to reduce to 0.015 to match the old grind's 1.5%-per-tick severity.
- **The wiring mirror can't account for all physics.** The §22 ram scenario mirror failed
  because step() applies drag, brake, and other forces beyond the bump law. Changed the pin
  to check the bumpLaw event attribution instead of trying to mirror the entire step().
- **Mutants must actually break the law, not augment it.** The first `bumpgrind` mutant
  added the grind ON TOP of the law, which the pins didn't catch. Had to change it to
  REPLACE the law (`const loss = null; a.speed *= 0.985; b.speed *= 0.985`).

## Housekeeping at exit (this close-out)

- STATE.md committed to main via its own PR (step 9 — a game merged).
- `node scripts/statepark.mjs park a` runs right after writing (slot-scoped handoff).
- Shift report published with `SHIFTREPORT_NOTES=/tmp/forge/a-shift-notes.json
  SHIFTREPORT_PUSH=1`.
- Dev server on :5173 stopped with `scripts/devstop.sh` (the only stop path; port free at
  exit).
- Game worktree `~/Dev/retrogames-forge-tidal-rung7` cleaned by the merge chain (branch +
  remote deleted, lane detached at origin/main).
- #6168 commented with the merge report; stays OPEN with `building` — no `shipped` label,
  no close.