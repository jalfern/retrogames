# STATE — FORGE slot a — 2026-12-12 close-out (TIDAL RUSH rung 11 `d422a59` via #6461)

**Live board:** https://jalfern.com/retrogames/forge — source of truth. This file is the
handoff, committed via its own squash-merged PR (step 9 — forge games merged this session).

## What shipped — FORGE slot a (TIDAL RUSH rung 11)

1. **TIDAL RUSH rung 11 — the headland skims, it does not anchor — LIVE.** PR #6461 merged
   `d422a59`; #6168 stays OPEN (`building`, rungs 1–11 in). Prod verified the honest way:
   the served lazy chunk `TidalRush-CxGLvkZ1.js` (traced via entry `index-DT3CK6fc.js`)
   carries the new law verbatim — `La=.1` / `Da=3`, the scrub + tangent-roll block, and
   the flat `speed*=.9` anchor is **gone** (minified chunk; grep content, never hashes).
   - **The gap (measured, not vibes):** the bay-boundary law was an anchor, not a wall.
     Flat `×0.90`/tick with frozen heading pinned a 17 m/s head-on AND a 70° glancing hit
     at ~1.1 m/s for 12 s+, 6 s of crawl to escape, and storm crosswind drove riders into
     it. Fresh probe: `/tmp/forge/tidal-wall.mjs` (pure Node, no browser) measured the
     before/after; `/tmp/forge/tidal-human.mjs` (12 Hz press/release P-controller) proved
     the trick verbs stay reachable by humans (sunny seed 7 done P3 t=82.6, misses=0).
   - **The law (`sim.js`, zero rng):** `into` = nose component along the outward ellipse
     normal; per-tick scrub `speed *= 1 − WALL_GRIND·into` (WALL_GRIND 0.10) and heading
     rolls toward the **tangent of travel** at `SKIM_RATE·into` rad/s (SKIM_RATE 3.0),
     signed toward travel direction. Position clamp untouched — the bay is still bounded.
     Measured: head-on 4.8 m/s at contact → racing speed by +2.5 s; glancing 7.1 → 14.7 by
     +3.5 s; steer-the-roll escape ≤3 s; storm parity holds.
   - **Proof:** tidalcheck §26 — 6 pins + mutants `wallgrind0` / `wallrate0`, both RED
     (`wallrate0` reproduces the old anchor to the decimal: vAfter=1.15). Suite **408/408**.
     Gates: lint trio 0 errors, `npm run build` clean, contractcheck 15/15, tidaldrive GREEN.
   - **New DEV hook:** `window.__tidalTest.craft()` — read-only hull + next-gate view.
     The pad is rebuilt from `keys` every tick, so probes must drive via press/release;
     `craft()` is what makes human-like driver probes possible at all.
   - **README:** rung-11 section + verify bullet + the two mutant lines + honest-gaps update.

2. **Chain mechanics:** #6168 stays OPEN after merge (no `Closes`); issue trail = resume
   comment → checkpoint `7db2b3f` → ship report with the prod chunk grep. **Step 8b:**
   rung-11 polish went as an addendum on the open QA pass **#6301** (six standing items;
   the addendum records the law change + §26 as the contract to re-measure against).
   SKYHOOK SALVAGE (#6424) was held by QA — skipped under the held-skip law; ladder was
   otherwise empty at session start, so the resumed rung-11 slot was the work.

## Next session, in order (folded queue — do not let these evaporate)

1. **Re-run the ladder first — it is the work** (#5260's recorded default). Open
   `feedback` items are QA-owned per #6178: an idle builder never picks up polish unasked
   (#6301, #6249, #6444 included).
2. **#6168 (TIDAL RUSH) stays OPEN** — rung 11 struck the boundary-anchor defect. Rung 12
   needs a **fresh measured target** (playtest first — the wall probe pattern in
   `/tmp/forge/tidal-wall.mjs` is reusable: pure Node, measures law deltas without a
   browser). If the warden/Jon agree the chain is done, propose closing via `jonq` — do
   NOT close a chain issue unilaterally.
3. **#6167 (HEXWARDENS chain) stays OPEN** — rung 10 needs a fresh measured target; the
   ford-floor pin sits exactly on its bound (8/40), so any sim behaviour change
   re-measures it before merge (#6421's recorded lesson).
4. **#3941 (GRIND CITY steer) stays OPEN** — flagship steer, another lane's context.
5. **Prod verification traps** (proven four times): `jalfern.com` 308s to `www.jalfern.com`
   (curl needs `-L`); games are LAZY chunks — fetch the game's own `<Game>-<hash>.js(.map)`
   and grep content, never the index hash, never a chunk hash (build bases differ).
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

- **Measure the defect before writing the law.** The wall probe ran in pure Node before
  any code changed: old-law numbers (1.1 m/s pin, 12 s stick) became the §26 pins' target
  and the mutant's red reproduction. "Fix" without a measured before is a vibe.
- **The pad is rebuilt from `keys` every tick.** Any probe that pokes `keys` directly is
  overwritten within one frame — drive through press/release, or expose a read-only
  getter (`craft()`) and steer with a controller loop.
- **Human-like driving is a separate gate from autopilot.** Auto races clean; that proves
  the sim runs, not that a human can play. A 12 Hz P-controller on real key events is the
  cheapest honest feel check (and it survived teardown races — don't debug probe deaths
  that don't block the verdict).
- **Minified prod chunks: grep the law, not the hash.** `speed*=.9` absent + `La=.1` /
  `Da=3` present is content proof; chunk hashes differ between local dist and prod builds.
- **Mutant `wallrate0` is the anchor witness.** SKIM_RATE→0 reproduces the old pinned
  speed to the decimal (vAfter=1.15) — the strongest possible "this mutant is real"
  signal. Keep one mutant per law constant that reproduces the old defect exactly.
- **Baseline-before-code is the only honest delta** (carried): stash, run at HEAD, pop,
  run again — that's what separates law changes from environmental failures.
- **Mutant runs freeze the worktree** — commit first, `mutateguard --check` before
  staging; `restoreAll()` leaves a clean tree.
- **A PR's `pull_request` CI event can never fire** (#3269) — `gh workflow run ci.yml
  --ref <branch>` dispatches `static` manually; forge-merge's check-runs fallback then
  sees it. Don't wait forever on a check that was never queued.

## Housekeeping at exit (this close-out)

- STATE.md committed to main via its own PR (step 9 — game merged).
- `node scripts/statepark.mjs park a` after the merge, from this worktree.
- Shift report: `SHIFTREPORT_NOTES=<file> SHIFTREPORT_PUSH=1 node scripts/shiftreport.mjs`.
- Dev server (:5173) stopped with `scripts/devstop.sh` — the only stop path.
- Lane worktree left detached at origin/main.