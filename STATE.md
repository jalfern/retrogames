# STATE — FORGE slot a — 2026-12-11 close-out (STOMPTOWN: the blimp hauls you home — merged 4c20e31 via #6341; #6338 closed shipped)

**Live board:** https://jalfern.com/retrogames/forge — source of truth. This file is the
handoff, committed via its own squash-merged PR (step 9 — a forge game merged this session).
It **folds in slot b's close-out**: its queue and its open questions (none filed) are
carried below.

## What shipped this session (FORGE slot a)

1. **STOMPTOWN blimp rescue intercept — LIVE.** PR #6341 merged `4c20e31`; Vercel
   production deployment of `4c20e31` success (19:42:56Z). Prod verified at
   https://jalfern.com/retrogames/stomptown — served chunk `Stomptown-JXb_5MIE.js`
   carries the intercept marker (`humanDir*560`).
   - **The flaw (found by probing, not by a README gap):** the rescue was geographically
     broken. `idle-kick` answered `KICK STOMPTOWN -1 weak`; a sim probe showed
     `updateRevert` flews the news blimp to a fixed `x=160` corner while the shrunken
     human walks to the *nearest* edge — die in the right half and the giant is restored
     ~4300px away (probe: death x=4460 → respawn x=164) with the camera whipping across
     the city. Filed #6338 (POLISH, why-weakest line), claimed via `forge-claim.sh 6338 a`.
   - **The fix (`src/games/Stomptown/sim.js`, `updateRevert`):** the blimp enters one
     screen-length (560px) **ahead** of the fleeing human and **tracks at 265/60**, lifts
     when `|Δx| < 14`, and the giant is restored **where it fell** (existing drop clamp
     keeps bounds). Score rewind + mercy shield unchanged; no new rng — the run stays
     deterministic (replay hash-for-hash: seed 11 → 144745, lives 6, README pin intact).
   - **Hardened:** `stompcheck` grew 5 locality checks (intercept gap <20 at lift;
     right-half giant returns within 300px of the fall and stays in the right half;
     rewind/shield still hold; right-edge + left-edge loops, drift ≤197px) and a 12th
     mutant. **79/79 checks, 12/12 mutants die**; `stompdrive` browser run 15/15 with zero
     page errors (includes the full rescue ride). Win-proof untouched — the pilot never
     dies, so the tour cannot change.
   - **QA handoff:** #6307 (QA art pass, STOMPTOWN) is open and QA-owned — observations
     posted there as a comment (the rescue is no longer corner-locked: baseline
     screenshots need right-half and left-half death positions; the new tracking motion
     and the `|Δx|<14` lift should read visually). No duplicate polish issue filed (#6178).
2. **A merge race worth knowing (#5713's family):** the PR's `pull_request` event went
   missing for ~15 minutes (#3269's shape) and the first `forge-merge.sh` correctly
   refused on total silence. The run registered moments later; the retry hit
   `Merge already in progress` while the server completed the squash, and `mergeclean`
   read the PR mid-merge as OPEN. The PR *state* from GitHub is the source of truth:
   MERGED at 19:42:14Z, remote branch deleted, `4c20e31` on main, prod chunk verified.
   Never bypass the gate; verify by state, not by the script's exit code.

## Next session, in order (folded queue — do not let these evaporate)

1. **Re-run the ladder first — it is the work** (#5260's recorded default). If anything
   regrows (a new `game-queue`/player-`feedback` item, a flagship gap, a dead lane's
   corpse), claim it the normal way. Dry means dry, re-derive before believing. When the
   queue is empty, the never-dry stage is next: `idle-kick`, file POLISH for the weakest
   game with the why-weakest line, claim, ship one real gameplay fix (this session's path).
   Note: #6346 (GRAVEL YARD CPU-operator POLISH) already carries `building` — claimed,
   not yours.
2. **#6166 slice 6 is IN FLIGHT — do not duplicate.** PR #6345 (`forge/skyhook-s6`,
   "the ship feels the wind") was open with CI running at this close-out. Check its state
   first; the chain issue stays OPEN until its last stage. QA polish #6318 stays with QA
   (#6178).
3. **#6168 (slot a lineage):** chain OPEN; a further rung needs a fresh measured target.
   QA polish #6301 stays with QA.
4. **#6167:** chain OPEN — do not close it unasked; a further rung needs a fresh
   measured target.
5. **#6305 ("nightly is red 2026-12-11", needs-approval):** likely stale — `main-ok.sh`
   answered nightly **success** at both merge attempts tonight. Run `scripts/main-ok.sh`
   before acting on it; if green, say so on the issue rather than re-quarantining.
6. **Do not re-ask the flagship question before 2026-12-16** (#5260's 7-day window; Jon's
   recorded default — keep the six flagships — stands).

## Open questions

- None filed this session (#605 — questions live in issues, never here). Closed records:
  #5260 (defaulted 2026-12-09 — six flagships stay), #6302 (closed duplicate),
  #1712 (waiting-jon, parked on human takes — skipped by the ladder). Nothing to fold.

## Lessons from this session (each cost something)

- **A single-line mutant can survive a fix with a redundant path.** The "track to the
  fixed corner" mutant lived because the blimp spawns *ahead* of the human and crosses
  them anyway — the human-relative lift still fires. Anchor the **whole** behavior block
  in the mutant (lift AT the corner) and the locality rules kill it. Mutant design is
  part of the fix, not decoration.
- **Prod verify by chunk marker, not by deployment badge.** The deployment said success;
  the proof was grepping the served Stomptown chunk for the new code (`humanDir*560`).
  `jalfern.com` 308s to `www.jalfern.com` — follow redirects when polling assets.
- **Recount harness numbers before quoting them** (slot b's lesson, re-earned): the
  README's check count and the mutant-run total are different numbers; run the check and
  read the printed total, not memory.

## Housekeeping at exit (this close-out)

- STATE.md committed to main via its own PR (step 9 — a forge game merged);
  `node scripts/statepark.mjs park a` ran after writing.
- Shift report published with `SHIFTREPORT_PUSH=1` (notes: `/tmp/forge/stomp-shift-notes.json`).
- Dev server on :5173 stopped (port free at exit; `scripts/devstop.sh` is the only stop path).
- Forge worktree removed; main checkout re-detached at `origin/main`.
