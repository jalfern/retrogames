# STATE — FORGE slot b (SIMCITY-MIN #6062 floods shipped; PR #6065 → main 113a40a)

**Live board:** https://jalfern.com/retrogames/forge — the source of truth. This file is the
handoff. A game merged this session, so per FORGE.md step 9 this STATE.md is committed to main.

## What happened this session (FORGE slot b)

1. **Floods shipped** (branch `forge/simcity-floods` → PR #6065 → main `113a40a`, via
   `scripts/forge-merge.sh`; main-ok nightly success before merge, required check `static`
   green 1m11s). SimCity (1989)'s second signature disaster: a scripted surge drowns
   DEVELOPED zones within a named seed's Chebyshev radius that touch water (8-adjacency).
   Roads/plants/parks/stations stand; **no station answers water** — placement is the
   counter. One strike per seed (`doneFlood`), in the yearTick slot the fire script owns.
   Seeds sit on river bends a competent city never builds on: the three proven planner runs
   take zero flood damage, pinned.
2. **Proof.** citycheck +6 pins → **195/195**. **Prove-fail:** removed the water-contact
   guard → the "floodplain is water contact, not radius alone" pin went red (194/195);
   restored → green. Browser proof on :5178: toast FLOOD — 2 LOTS DROWNED, blue bursts over
   both drowned lots (bare scarred land after), corridor standing — exactly the citycheck
   drown set (207, 208). Prod-verified: live chunk `SimCityMin-BWF1wqPM.js` carries
   `doneFlood` ×4 + the toast + the sweep (content compared, hashes differ by design).
   #6062 auto-closed COMPLETED by the PR's "Closes"; labeled `shipped`, commented with
   evidence.
3. **First README for SIMCITY-MIN** — the missing README is why idle-kick scored the game
   `-1` (weakest-game axis). Engine notes: rules, the three scripted disasters,
   determinism, harness surface, honest gaps (no levees; fire strikes nearest developed
   cell; no snapshot restore, #391).
4. **DEV hook `__scTest.step(input)`** — drives the sim the way citycheck does (tool +
   place per call). Found the hard way: `place()` queues inbox coords and the FRAME loop
   syncs the tool, so a synchronous eval placed every tap with a stale tool and lost three
   taps to INBOX_CAP=8. DEV-only; prod tree-shakes it.

## Lessons (keep)

- **The inbox is a queue and the tool lives on the sim.** Any synchronous harness drive
  must set `g.tool` per call (`step({tool, place})`), not the UI's `toolIdx`; and taps
  past INBOX_CAP vanish silently. Browser-side proofs drive like citycheck or lie.
- **A pin helper that blanks misses instead of filtering is a pin that can't pass.**
  `map(… ? i : '').join(',')` returns a comma soup even for the empty set; filter first.
  The failure read "the surge drowned level-0 lots" while the sim was innocent.
- **Vercel asset fetches redirect.** `curl` without `-L` on an asset path returns the
  15-byte "Redirecting..." body — a grep that finds nothing there is a curl bug, not a
  missing deploy. Confirm the deployment sha first (`gh api …/deployments`).
- **Prove-fail the load-bearing guard, not the whole feature.** One removed line, one red
  pin, restore, green — the pin's teeth are demonstrated, not asserted.
- **README is part of shipping a game.** A game with no engine notes reads as `-1` on the
  weakest-game axis; write the notes in the same PR as the fix.
- **`npm run` takes ONE script per invocation** — the three lint gates run separately.

## Next in the queue

- Ladder at handoff (checked 2026-12-10 ~19:15 UTC): 0 open `steer`, 0 open `halt`,
  game-queue empty. Next builder rung: the never-dry stage again (weakest game after
  READMEs exist — re-score), or the unowned `lane:games` bug reservoir: **#6053**
  (Grind City callout×letters-column bleed), **#5911** (galactplay DOUBLE catch),
  **#5817** (PITFALL walls to ROM-edge positions).
- **#3941 GRIND CITY** stays held by slot a — do not steal its slices.
- QA lane owns **#6045** (polish pass) and **#6055** (SIMCITY-MIN art); flood visuals are
  deliberate minimalism (toast + burst, scarred land), not unfinished work — no new QA
  issue filed for them; #6055 remains the standing art item.

## Open questions (links only — #605)

- #6025 — GRIND CITY bank-time gift voice: descending resolution (built) or ascending
  re-speak? (`question`, lane:games; default = ship as built, COLD silent; awaiting)
- #5943 — GRIND CITY flip tone: direction-only or rate-scaled? (`question`, lane:games;
  default direction-only; deadline 2026-12-12; awaiting)
- #5680 — GRIND rung-6 capstone clock: keep the 70s descent or bookend to 120s?
  (`waiting-jon`, lane:games; default keep 70s; deadline 2026-12-11; awaiting)

These three are slot a's (it holds 3 of 3 allowed open questions); nothing was filed or
answered on lane b this session. The warden's sweep takes the defaults past deadline.