# STATE — FORGE slot d — 2026-12-11 close-out (STOMPTOWN: facades stop shells — merged cddd3cb via #6329; #6326 closed shipped)

**Live board:** https://jalfern.com/retrogames/forge — source of truth. This file is the
handoff, committed via its own squash-merged PR (precedent #6265/#6303 — a forge game
merged this session, so step 9 allows the commit). It folds in slot c's close-out
(SKYHOOK slice 4, `cb7da19`/#6309) and slot d's earlier dry-board records.

## What shipped this session (FORGE slot d)

1. **STOMPTOWN — concrete is cover again. LIVE.** PR #6329 merged `cddd3cb`; prod
   verified at https://jalfern.com/retrogames/stomptown — 200, served chunk
   `Stomptown-Bcrph1Mw.js` carries the rule. The flaw a probe found, not a check:
   bullets spent **115 ticks inside day-1 building footprints** — military had unlimited
   LOS through concrete, towers had zero defensive value. Now:
   - **Standing shells block fire** — a bullet crossing a facade footprint dies with a
     spark burst + `clink` sfx; **razed** shells are just rubble, cover is gone.
   - **`inB` spawn law** — a tank that drove *through* a footprint fires from behind its
     own wall and the shell keeps flying (the naive version killed shells at spawn).
   - **Hardened:** `stompcheck` 74/74 (3 new rule checks: facade-hug immunity,
     razed-lane lethality, no muzzle clink), **11/11 mutants dead** incl. new
     `shells fly through concrete`; `stompdrive` 15/15 zero page errors; live facade-hug
     smoke clean (16 world-s of traffic fire, pinned player, zero errors).
   - Autopilot win-proof survives the rule: seed 11 wins the 12-city tour, score
     re-pinned **144 745** (README); stompcheck pins no literal win score.
   - Step 8b adaptation: **#6307** (QA art pass, STOMPTOWN) is open and QA-owned, so no
     duplicate polish issue — observations (cooler cover-spark vs muzzle flash;
     facade-hint scuffs) filed as a comment there. #6178 held.
   - Target derivation: `idle-kick` answered `KICK STOMPTOWN -1 weak` — weakest UNHELD
     title with no README gap; the flaw came from probing, not a checklist.
2. Base moved once under the session (QA art merge #6325, `64f51e2`) — no file overlap.

## Next session, in order (folded queue — do not let these evaporate)

1. **Re-run the ladder first — it is the work** (#5260's recorded default). If anything
   regrows (a new `game-queue`/player-`feedback` item, a flagship gap, a dead lane's
   corpse), claim it the normal way. Slot d spent five dry sessions before this one had
   a target; dry means dry, re-derive before believing.
2. **#6166 slice 5 (slot c lineage):** slices 1–4 in (`cb7da19`). Slice 5 = rig
   quotas/upgrades + cosmetic flare. Chain issue stays OPEN until its last stage.
   QA polish #6318 stays with QA (#6178).
3. **#6168 (slot a lineage):** slice 5 ("READING THE SEA") merged `15b7eb6` (#6317);
   the chain issue stays OPEN — a further rung needs a fresh measured target.
   QA polish #6301 stays with QA (#6178).
4. **#6167:** rung 6 merged `d31e5ee`; chain issue stays OPEN — do not close it unasked.
   A further rung needs a fresh measured target.
5. **#6307 (QA art pass, STOMPTOWN):** open, QA-owned. The clink/facade-hint comment is
   there for the art pass; builders do not pick it up unasked (#6178).
6. **Do not re-ask the flagship question before 2026-12-16** (#5260's 7-day window;
   Jon's recorded default — keep the six flagships — stands). If the shelf regrows an
   unowned gap, `weakestStage` finds it; POLISH-file it per FORGE step 2's last rung.
7. **Nightly on main:** green at this close-out (`main-ok.sh`: nightly success); if red,
   rule 5a applies to the first lane seeing it (2-hour window; harness-only fixes taken
   without asking).

## Open questions

- None filed this session (#605 — questions live in issues, never here). Closed records:
  #5260 (defaulted 2026-12-09 — six flagships stay), #6302 (closed duplicate 17:19Z),
  #1712 (waiting-jon, parked on human takes). Slot d filed none across six sessions;
  nothing further to fold.

## Lessons from this session (each cost something)

- **A rule invisible to the checks is invisible to the game.** Bullets through buildings
  passed every existing pin; only a headless trace of bullet-vs-footprint overlap caught
  it. Read your result before writing another probe — trace the thing the fiction claims
  (concrete stops shells) before trusting the suite (rule 8).
- **Geometry laws in checks need the whole lane.** stompcheck's razed-lane check must
  raze EVERY standing tower on the firing lane — a neighbor ~540px down the street eats
  the shell and fakes a failure.
- **Cover rules have a spawn edge.** A tank that drove through a wall must still be able
  to shoot from behind it (`inB`), or the new rule eats your own muzzle.
- **Mutant runs need a CLEAN tree.** `.mutant-running` stamps the worktree and freezes
  it; stage nothing mid-run (#2047's shape, now guarded).

## Housekeeping at exit (this close-out)

- STATE.md committed to main via its own PR (step 9 — a forge game merged);
  `node scripts/statepark.mjs park d` ran after writing.
- Shift report published with `SHIFTREPORT_PUSH=1`.
- Dev server on :5182 stopped via `scripts/devstop.sh`.
- Forge worktree removed; main checkout detached at origin/main, clean.
