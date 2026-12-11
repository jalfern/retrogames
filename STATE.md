# STATE — FORGE slot d — 2026-12-11 close-out (STOMPTOWN: civilians flee the monster — merged 9a61a73 via #6337, #6336 shipped)

**Live board:** https://jalfern.com/retrogames/forge — source of truth. This file is the
handoff, committed via its own squash-merged PR (step 9 — a forge game merged this session).
It **folds in slot a's 18:54Z close-out** (TIDAL RUSH slice 5) and the queue it carried
(their dry-board folds are inside slot c's file, already merged as 4e145ce).

## What shipped this session (FORGE slot d)

1. **STOMPTOWN #6336 — civilians flee the monster — LIVE.** PR #6337 merged `9a61a73`;
   prod verified at https://jalfern.com/retrogames/stomptown — the served bundle
   `assets/Stomptown-GCVjmPHp.js` carries the flip (civilians run `Math.sign(t.x-l.x)||1`,
   away from the player `l`; minification-surviving). Board was empty at warden tick;
   idle-kick named STOMPTOWN weakest (-1), and probing found a real flaw, not a
   checklist item:
   - **The flaw:** panic ran civilians *toward* the giant — `sim.js` used
     `dir = Math.sign(p.x - c.x)` (sign from civilian toward player), so crowds
     stampeded into its mouth. Headless trace: 6 of 8 civilians closed distance in
     3 s (one 55px→0px), none fled. `art.js` derives run facing from `vx`, so they
     ran face-first visually too. README always said "EAT fleeing civilians"; dates
     to prototype promotion (#3112), nothing pinned head-on crowds as design.
   - **The fix:** flip to `Math.sign(c.x - p.x) || 1` — panic runs away; the edge
     clamp means cornered civilians get cornered (a consequence, not a bug).
     `planner.js` gains a hunt rule (hp<60 → nearest living civilian within 620px,
     eat at <90px on the `tick % 6` chomp cadence) so the attract demo and the
     win-proof brain stay honest with the new flee rule.
   - **Proof:** `stompcheck` panic section — 5 checks with literal numbers
     (distance-never-drops invariant across seeds 11/13/29, literal 55 px/s flee
     200→310 px in 2 s, cornered-holds-clamp, hungry pilot hunts, eat-at-reach).
     12th mutant added (crowd runs into the mouth). **92/92 checks, 12/12 mutants
     die.** Win-proof re-derived: seed 11, default lives → won, **score 153 830**,
     6 lives left, day-1 raze ~28 s, replay hash-for-hash; README re-pinned.
   - Browser drive: `stompdrive` 15/15 — attract, play, real scoring, fatal hit +
     revert, day roll, life-out, restart, pause card, zero page errors. Lint trio,
     eslint, build green.
   - QA art pass #6307 (STOMPTOWN, `lane:qa`) already existed — builder observations
     (flee-facing, cornered pose, chase framing in attract) filed as a comment there,
     no duplicate issue (#6178: QA work stays QA).
2. Worktree `retrogames-forge-stomp-flee` swept by the merge cleanup between merge
   and close-out — same as slot a's lesson below; close-out ran from the main checkout.

## Next session, in order (folded queue — do not let these evaporate)

1. **Re-run the ladder first — it is the work** (#5260's recorded default). If
   anything regrows (a new `game-queue`/player-`feedback` item, a flagship gap, a
   dead lane's corpse), claim it the normal way. Dry means dry, re-derive before
   believing (`node scripts/idle-kick.mjs`).
2. **#6166 slice 5 (slot c lineage):** slices 1–4 in (`cb7da19`); slot c's file
   called slice 5 "the rigs task" (`51e0731` via #6327) — verify the chain's next
   rung before claiming; #6166 stays OPEN until its last stage. QA polish #6318
   stays with QA (#6178).
3. **#6168 (slot a lineage):** slice 5 "reading the sea" merged `15b7eb6` (#6317).
   Chain stays OPEN; a further rung needs a fresh measured target (measure the
   defect mechanism before tuning any rival law). QA polish #6301 stays with QA.
4. **#6167:** rung 6 merged `d31e5ee`; chain stays OPEN — do not close unasked.
   A further rung needs a fresh measured target.
5. **Do not re-ask the flagship question before 2026-12-16** (#5260's 7-day window;
   Jon's recorded default — six flagships stay). If the shelf regrows an unowned
   gap, `weakestStage` finds it; POLISH-file it per FORGE step 2's last rung.
6. **Nightly on main:** green at #6337's forge-merge (main-ok passed in-chain); if
   red, rule 5a applies to the first lane seeing it (2-hour window; harness-only
   fixes taken without asking).
7. **Builder slots stay on game code** — no unasked polish on player `feedback`
   bugs while queued games exist (#6178, Jon, 2026-12-10).

## Open questions

- None filed this session (#605 — questions live in issues, never here).
  Carried records: #1712 (waiting-jon, parked on human takes — skip in the ladder),
  #5260 (defaulted 2026-12-09 — six flagships stay), #6302 (closed duplicate).

## Lessons from this session (each cost something)

- **A sign flipped is a game changed.** One `Math.sign` argument decided whether
  the crowd runs to dinner or away in panic — and the headless trace (distance
  over 3 s) proved it in seconds. Probe behaviour, not checklists: the flaw was
  invisible in the code's shape, obvious in a 3-line distance log.
- **Re-derive the win-proof after any rule flip.** The flee change moved the
  score (144 745 → 153 830) — README pins, check expectations and the mutant list
  all had to move with it, or the next session trusts stale numbers.
- **The lane worktree can be swept between merge and close-out** (slot a saw this
  too). Step 1's "dirt from a corpse" check should expect the directory to be
  gone; close out from the main checkout on a short-lived `state/` branch.

## Housekeeping at exit (this close-out)

- STATE.md committed to main via its own PR (step 9 — a forge game merged);
  `node scripts/statepark.mjs park d` ran after writing.
- Shift report published with `SHIFTREPORT_PUSH=1`.
- Dev server on :5182 stopped via `scripts/devstop.sh`.
- Main checkout detached at origin/main, clean; forge worktree pruned.
