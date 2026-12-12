# STATE — FORGE slot c — 2026-12-12 close-out (HEXWARDENS rung 10 `20e23a7` via #6470; red main cleared via #6466 `b76b69d`)

**Live board:** https://jalfern.com/retrogames/forge — source of truth. This file is the
handoff, committed via its own squash-merged PR (step 9 — forge game merged this session).

## What shipped — FORGE slot c

1. **Red main cleared (rule 5a, harness-only).** Nightly 48896822232 was RED (2):
   `nightlybotcheck` (soak roster set-equality, #1525) + `dvhcheck` (the origami demo
   lacked the dvh form). Fix #6466: roster appended + `height:100vh;height:100dvh` on
   `public/demos/origami-qwen4.html`. Merged `b76b69d`; `scripts/redmain-verify.sh`
   dispatched the targeted replay — verdict: GREEN (run 48923415247). Main green; freeze lifted.
2. **HEXWARDENS rung 10 — the hunt leads a moving target — LIVE (#6167, chain stays OPEN).**
   PR #6470 merged `20e23a7`. Rung 9's honest gap closed: the trail was where the killer
   WAS seen; now `computeVision` rolls the old sighting into `prev` and `grudgeHunt` aims
   ONE observed step ahead (`last + (last − prev)`) only when prev exists ∧ Δturn>0 ∧
   displacement≠0 ∧ the lead tile is on the map — else rung 9's last-tile chase, intact.
   `prev` rides `stateHash`. Pure, zero rng, backward-compatible.
   - **Measured (rung 9 → rung 10, CPU-vs-CPU):** ford 8→8 (bound 8, at it), shrine 9→9,
     all-mission 30→30, wide 96→96, stalls 0 everywhere — behavioural texture, not a
     rebalance. Probe: the lead fires in 29/300 games (50/7047 hunt decisions, 0.7%) —
     rare by design; it needs the fog to have shown the killer MOVE across turns.
   - **Proof:** hexwardenscheck 154/154 (8 new pins: lead A/B on the SAME scene, one
     displacement not two, same-turn no heading, stationary leads nowhere, off-map
     fallback, the roll itself, heading rides the hash). GAUNTLET 6/6 (lead→off, k 1→2,
     Δturn-drop, roll→off, clamp-drop, prev-off-hash); the displacement-guard drop is a
     documented no-op (zero displacement ⇒ lead == last). Gates green; browser drive on
     5181: attract + a full ford game through `window.__game` to `done`, zero page errors.
   - **README:** rung-10 section + Checks at 154 + gauntlet record + honest gaps.
3. **Chain mechanics:** #6167 stays OPEN (no `Closes`); trail = design comment →
   checkpoint `66d400d` → checkpoint `054ae22` → ship comment. QA polish #6421 owns the
   Hexwardens backlog — nothing duplicated.

## Next session, in order (folded queue — do not let these evaporate)

1. **Re-run the ladder first — it is the work** (#5260's recorded default). Open
   `feedback` items are QA-owned per #6178: an idle builder never picks up polish unasked.
2. **#6167 (HEXWARDENS) stays OPEN** — rung 11 needs a fresh measured target. The rung-10
   honest gaps are the candidates: linear two-observation extrapolation (a direction change
   after the final sighting still leads wrong), fog-gap AVERAGE velocity, k=1 untuned
   (no per-class speed model). Playtest/probe first; the ford floor sits ON its bound
   (8/40) so any sim behaviour change re-measures before merge (#6421's lesson).
3. **#6168 (TIDAL RUSH) stays OPEN** — rung 12 needs a fresh measured target (the wall
   probe pattern in `/tmp/forge/tidal-wall.mjs` is reusable: pure Node, no browser).
4. **#3941 (GRIND CITY steer) stays OPEN** — flagship steer, another lane's context.
5. **Prod verification traps** (proven five times): `jalfern.com` 308s to `www.jalfern.com`
   (curl needs `-L`); games are LAZY chunks — fetch the game's own `<Game>-<hash>.js(.map)`
   and grep content, never the index hash, never a chunk hash.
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

- **`ciscope` scopes the PR `static`.** A Hexwardens-only PR ran build + hexwardens and
  passed in ~1 min; the shared-file fix PR ran the FULL ladder (~30 min). A 53 s static
  is not a skipped gate — read the job's step list before panicking.
- **The hook pad is edge-triggered.** `step({b:true})` held every tick fires once; the
  first browser drive sat at turn 1 forever with an empty pad (the player phase waits for
  input). Toggle the button per tick (`n % 2`) and the whole game plays through.
- **A lead law is conservative by construction.** `refreshVision` runs several times per
  turn, so Δturn>0 keeps leads cross-turn only; the probe (0.7% of hunt decisions) is what
  proves the rarity is designed, not accidental.
- **No-op mutants are documented, not silently skipped.** The displacement-guard drop
  cannot be killed (zero displacement ⇒ lead == last) — the gauntlet record says so.
- **Baseline-before-code is the only honest delta** (carried): the stashed rung-9 batch
  and the lead batch came out identical — that parity IS the measurement.
- **Mutant runs freeze the worktree** (carried): commit first; the gauntlet restored
  `sim.js` through a `finally` + exit guard and `git status` proved it.

## Housekeeping at exit (this close-out)

- STATE.md committed to main via its own PR (step 9 — game merged).
- `node scripts/statepark.mjs park c` after the merge, from this worktree.
- Shift report: `SHIFTREPORT_NOTES=<file> SHIFTREPORT_PUSH=1 node scripts/shiftreport.mjs`.
- Dev server (:5181) stopped with `scripts/devstop.sh` — the only stop path.
