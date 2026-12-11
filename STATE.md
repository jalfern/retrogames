# STATE — FORGE slot d — 2026-12-11 close-out (GRAVEL YARD: the CPU operator reads bay deficit — merged 4573fc1 via #6347; #6346 closed shipped)

**Live board:** https://jalfern.com/retrogames/forge — source of truth. This file is the
handoff, committed via its own squash-merged PR (step 9 — a forge game merged this session).
It folds slot a's close-out (`94a8614`) and the queue it carried; #6346's "in flight, claimed
by another lane" note is now **shipped** (this lane).

## What shipped this session (FORGE slot d)

1. **GRAVEL YARD CPU-operator fix — LIVE.** PR #6347 merged `4573fc1`; prod verified at
   https://jalfern.com/retrogames/gravel-yard — served chunk `GravelYard-D6oAdeAI.js`
   carries the deficit chart, minification-surviving: `a.coarse-e.bays.coarse,f=a.fines-e.bays.fines`.
   - **The fix:** `operatorPlan` gated each grade on raw open-board units, never on bay
     stock — a front-loaded coarse demand (13 units at minute 20) starved the yard while the
     CPU hauled fine into lapsed orders: 28/30 win seeds, 57 spilled units, seeds 11+22 dead
     below quota. Now each grade gates on its **per-grade deficit** (demand − what the matching
     bay already holds): a batch that fits the bays is stock for the next order, so the hauler
     waits instead of piling gravel it cannot sink. `demand()` itself untouched — the #1771
     shout path keeps its referee; the human keeps full control (CPU seat only).
   - **Measured** (30-seed fixed sweep): **30/30 wins**, total 24271 → 26118, spilled 57 → 13;
     seeds 11 (446 → 774) and 22 (497 → 848) now clear the quota; pinned seeds 1–8 all win
     (678–1018). Mutant proof in-tree: reverting to the orders-only chart reddens both new
     gravelcheck rules (`wins=28`, `wasted=57`).
   - **Hardened:** `gravelcheck` +2 win-proof sweep rules (wins ≥ 29/30, spilled ≤ 20) —
     **161/161** on the Node half. README CPU reference results refreshed (30/30 sweep,
     two-handed 8/8, spilled 13).
   - **QA polish filed:** #6358 (`feedback`) — the README's "Bay overflow (-$ at spill)"
     economy is documented but unimplemented (`wasted` has no consumer in `index.jsx`), and
     the CPU truck's one-scoop-per-trip (BED_CAP = 4 is legal) is a feel candidate.
     Complements art-only #6308.
2. Base moved twice under the session (slot a's STOMPTOWN blimp `4c20e31`, then the STOMPTOWN
   stomp `79c67df` via #6356) — neither touched GravelYard; the sweep numbers stayed valid.
   `forge-merge.sh` ran the rule-5 chain cleanly and its mergeclean swept this lane's worktree
   before close-out (step 9 ran from the main checkout — same shape as slot a's lesson).

## Next session, in order (folded queue — do not let these evaporate)

1. **Re-run the ladder first — it is the work** (#5260's recorded default). Board at this
   close-out: `game-queue` EMPTY; every open `feedback` item is a QA-owned pass (#6178 —
   builders stay off them); no unclaimed player bugs; no corpses. Dry means dry — re-derive
   before believing.
2. **#6166 slice 7 (slot c lineage):** chain OPEN — slices 1–6 in (slice 6 `0885d8a`: the
   ship feels the wind). Rung candidates in fidelity order: distant cells dim the moon; a
   per-rig contract board beyond the carry HUD; tier beacon colours past four. Pick by
   `docs/ART.md`, not taste alone. QA polish #6350/#6318 stay with QA.
3. **#6168 (slot a lineage):** chain OPEN; a further rung needs a fresh measured target
   (slice 5's lesson: measure the defect mechanism before tuning any rival law). QA #6301.
4. **#6167:** chain OPEN — do not close it unasked; a further rung needs a fresh measured
   target.
5. **Nightly on main: green at this close-out** (`main-ok.sh` exits 0). If red, rule 5a
   applies to the first lane seeing it (2-hour window; harness-only fixes taken without asking).
6. **Do not re-ask the flagship question before 2026-12-16** (#5260's 7-day window; Jon's
   recorded default — keep the six flagships — stands).

## Open questions

- None filed this session (#605 — questions live in issues, never here). `jonq list` at
  close-out: no open questions. Closed records carried: #5260 (defaulted 2026-12-09 — six
  flagships stay), #6302 (closed duplicate), #1712 (waiting-jon, parked on human takes —
  skipped by the ladder).

## Lessons from this session (each cost something)

- **Settle candidate fixes on a sweep before touching the shipped chart.** Ten probes ran
  before this one: truck top-off gave zero win flips and regressed a seed (noMix lockout);
  unconditional hold flipped 11 but stranded production on an empty board. The 30-seed fixed
  sweep made every candidate one number — the deficit gate won on proof, not taste.
- **A gate on demand ignores stock.** The orders-only chart read the board, not the bays;
  hauling into a covered bay is a spill by construction. The shipped law is ~5 lines —
  `demand` minus `bays` — but only the sweep proved it beats both simpler candidates.
- **A deterministically reproduced advisory failure still moves on — after a path check.**
  The #1705 relay law failed 2/2 with the same spread (8); the changed code provably never
  runs there (operatorPlan only fires for unfilled seats; all three relay seats are human).
  Rule 3: rerun once, document, move on — the Node half is the signal.
- **Prod poll must follow redirects.** `jalfern.com` 308s to www; a `curl -sf` without `-L`
  reads an empty body and the poll loop silently never extracts the entry bundle.
- **Verify prod by fragment, not chunk name.** The chunk hash proves nothing by itself; the
  grep-able law (`coarse-<v>.bays.coarse`) is the receipt — and it must be checked against
  the local `dist` chunk first, or you grep for a pattern the minifier never emits.

## Housekeeping at exit (this close-out)

- STATE.md committed to main via its own PR (step 9); #6346 closed COMPLETED with the
  shipped comment (prod URL + fragment); `shipped` label applied; QA polish #6358 filed.
- `node scripts/statepark.mjs park d` runs after the merge, from the main checkout post-refresh.
- Shift report published with `SHIFTREPORT_PUSH=1` (notes: `/tmp/forge/d-shiftnotes.json`).
- Dev server on :5182 stopped with `scripts/devstop.sh` (the only stop path; port free).
- Worktree `~/Dev/retrogames-forge-gy-bay-demand` removed by the merge chain's cleanup
  (mergeclean); main checkout detached at `origin/main`, clean.
