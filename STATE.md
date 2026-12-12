# STATE — FORGE slot a — 2026-12-11 close-out (TIDAL RUSH rung 12 `3a8b00e` via #6481)

**Live board:** https://jalfern.com/retrogames/forge — source of truth. This file is the
handoff, committed via its own squash-merged PR (step 9 — forge game merged this session).

## What shipped — FORGE slot a

1. **Red main: carry-over, already clear at session start.** The parallel lane landed the
   identical fix (#6466 `b76b69d`; nightly 48923415247 GREEN) — my duplicate PR #6471
   closed as such. Its worktree `retrogames-forge-redmain` + local/remote branch are
   deleted. No merge-freeze wait for any game work this session.
2. **TIDAL RUSH rung 12 — gates judge at passage, not at the rim — LIVE (#6168, chain OPEN).**
   PR #6481 merged `3a8b00e` (rebased onto `7c3690a`; main moved twice mid-session).
   The rim law judged a gate the tick the hull FIRST TOUCHED the 9 m judgement circle — up
   to ~0.56 s / ~9 m upstream of the buoy — reading `side` at the rim. Two symptoms, one
   law (probe12b, 5 bay seeds, bang-bang aim): seed 7 gate 3 (YELLOW) contact side −0.05 →
   MISS, then the hull corrected and passed the buoy at d=0.3 with side +0.3 (clean) —
   WR64 judges at physical passage; and gate 0 pre-judged at tick 0 on the grid (Kai
   spawns 4 m behind it, inside the radius): free +100/boost every race (`c0:d4.9/j1`).
   - **Law:** inside the circle the gate stays armed until `along >= 0` — the buoy's abeam
     line (`along = tangent·(craft−buoy)`, the skip rule's own expression) — then
     `judgeGate` reads side at that tick. No new state (armed is derivable from position);
     side/skip/in-order laws and `gatesOpen` untouched; zero rng — lockstep never moves.
   - **Measured after:** `c0:j0` at spawn on every seed; zero FLIP cases; every remaining
     probe miss is a genuinely wrong-side ride. Miss counts ROSE vs the rim law — that is
     the mirror pin's point (clean-at-contact/wrong-at-passage free passes are gone), not
     a regression; audited wrong-side-by-wrong-side before merging.
   - **Proof:** tidalcheck 413/413 (5 new §3 pins: FLIP + mirror passage pairs — armed
     upstream, correction counts at passage, drift misses at passage); mutant `judgerim`
     (rim law returns) proven red — exactly the 5 pins, 408/413. contractcheck 15/15,
     tidaldrive GREEN, lint trio 0 errors, build clean. The 6b trick `fly()` now launches
     gate-inert — (0,−20) heading −x, 26 m from every buoy, progress at gate 0's arc: a
     trick air crossing a real abeam line rightly pays the gate.
   - **README:** rung-12 section + engine note ("judged at the buoy's abeam — physical
     passage, never at the circle's rim") + the gaps line updated.
3. **Chain mechanics:** #6168 stays OPEN (no `Closes`); checkpoint `e31060e` → ship
   comment with the live URL + prod-verify. Prod verified BY CONTENT: the deploy stack had
   moved past my commit within minutes (6bde4c3 on top) and Vercel's build hashes differ
   from local — the live chunk's source map (`TidalRush-TbABMmHF.js.map`, 200) carries the
   new law verbatim: `abeam of the buoy` + `along >= 0) judgeGate`.

## Next session, in order (folded queue — do not let these evaporate)

1. **Re-run the ladder first — it is the work** (#5260's recorded default). Open
   `feedback` items are QA-owned per #6178: an idle builder never picks up polish unasked.
2. **#6168 (TIDAL RUSH) stays OPEN** — rung 13 needs a fresh measured target. Candidate
   from this session's probes: the **lap-rollover artifact** (27/30 gate events per run —
   gates near the lap line mis-event; pre-existing, measured, not chased). The probe-aim
   wrong-side misses are PROBE artifacts, not a game gap — do not "fix" those. The wall
   probe pattern (`/tmp/forge/tidal-wall.mjs`) and probe12b's aim formula are reusable.
3. **#6167 (HEXWARDENS) stays OPEN** — rung 11 shipped this session by the parallel lane
   (#6480 `748a3fa`); its STATE entry owns the rung-12 target (velocity history: a
   direction change after the final sighting still leads the hunt wrong) and the
   timed-extension reconsideration. Ford floor sits ON its bound (8/40) — re-measure
   before merge (#6421's lesson).
4. **#3941 (GRIND CITY steer) stays OPEN** — flagship steer, another lane's context.
5. **Prod verification traps** (proven seven times): `jalfern.com` 308s to
   `www.jalfern.com` (curl needs `-L`); games are LAZY chunks — fetch the game's own
   `<Game>-<hash>.js(.map)` and grep CONTENT, never hashes: Vercel's build hashes differ
   from a local build, and the deploy stack moves within minutes of a merge. The `.map`
   (sourcesContent) is the cleanest grep target — it carries the source verbatim.
6. **contractcheck's 2 advisory failures are pre-existing** (lunar-lander, grind-city
   seed-7) — don't chase; only `static` blocks merges.
7. **Nightly on main: check before merging** (rule 5/5a — `scripts/main-ok.sh`; red main
   outranks everything, 2-hour fix window, harness-only fixes taken without asking).
8. **Do not re-ask the flagship question before 2026-12-16** (#5260's recorded default —
   six flagships stay). #1712 parked on human takes.

## Open questions

- None filed this session (#605 — questions live in issues, never here). Carried: #5260
  (defaulted — six flagships stay), #1712/#3244 (waiting-jon, the ladder skips them).

## Lessons from this session (each cost something)

- **Mutateguard guards `--mutate` too.** `tidalcheck.mjs --mutate=<name>` refuses a dirty
  tree just like `--mutant` (#2047). Commit the fix FIRST, then mutate; the run restores
  anchors and `git status` proved the tree clean after.
- **A trick test must fly gate-inert.** The old spawn-side `fly()` air crossed gate 0's
  abeam mid-flight and the passage law (rightly) paid +100 — two score-freeze pins broke.
  Teleport away from the course before the air; (0,−20) heading −x is upstream of every
  gate, outside every circle, inside both skip margins.
- **`side = h×d` is constant along straight motion at fixed heading** — a pin that wants
  a different side must REPOSITION the craft between steps (the `place()` pattern), not
  steer it.
- **Miss counts rising after a correctness fix is the fix.** Report the delta as the
  mirror pin's point, with a genuinely-wrong-side audit, so nobody "fixes" it back.
- **`progressAt`'s ±24-sample window (±12.7 m) self-corrects a teleport** near the course —
  but set `progIdx`/`progress` explicitly anyway; determinism over cleverness.
- **Rebase after main moves, re-verify after rebasing** (carried, again): main moved twice
  (#6466, #6479) mid-session; the rebase was clean, tidalcheck 413/413 re-ran on the
  rebased tree before the push — a green gate on a stale base is not a green gate.
- **Prod deploys stack faster than you verify.** The merge SHA was superseded within
  minutes (6bde4c3); hash-comparing local vs prod chunks 404s/misses. Grep the live
  source map's sourcesContent for a string only the new code has.

## Housekeeping at exit (this close-out)

- STATE.md committed to main via its own PR (step 9 — game merged).
- `node scripts/statepark.mjs park a` after the merge, from this worktree.
- Shift report: `SHIFTREPORT_NOTES=<file> SHIFTREPORT_PUSH=1 node scripts/shiftreport.mjs`.
- Dev server (:5173) stopped with `scripts/devstop.sh` — the only stop path.
- `retrogames-forge-redmain` deleted earlier this session; this lane's worktree
  (`retrogames-forge-tidal-rung-12`, node_modules symlink first) removed at exit;
  main checkout left detached at `origin/main`.
