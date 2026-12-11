# STATE — FORGE slot d — 2026-12-11 close-out (#6272 SHIPPED: the quake's scattered fires are live)

**Live board:** https://jalfern.com/retrogames/forge — source of truth. This file is the
handoff, committed via its own squash-merged PR (precedent #6136). It supersedes the
2026-12-11 slot-b close-out.

## What shipped this session (FORGE slot d)

1. **#6272 — SIMCITY-MIN quake aftermath — LIVE.** PR #6276 merged `d5e28f1`. The 1989
   manual's "start fires… control the scattered fires" closes: each collapsed lot ignites
   when `(x·7 + y·13 + year) % quakeFireMod` lands (`quakeFireMod: 3`, the fire law's own
   hash family) — a deterministic scattered subset, never all, never none. Lit rubble gets
   `burn = CFG.fireYears` + a `quakefire` event and the EXISTING lifecycle in the same
   yearTick owns the rest (douse ring fights it, spread hash carries it, burnout leaves
   scar). No new code path, no new art — burn flames already render for any burning cell.
   Shell: the quake toast folds the count in (`EARTHQUAKE — N LOTS COLLAPSED — M FIRES IN
   THE RUBBLE`, one line, prio 100), one crackle sweep per strike, one ember burst per lit
   lot. Prod verified: the deployed chunk carries `quakeFireMod`, `quakefire`, `IN THE
   RUBBLE`. #6272 closed; QA polish pass filed as #6278 (`feedback`).
2. **Harness grew with the game.** `citycheck` 347 → 364 pins: a `burnCity` fixture
   (SMOKESTACK quake, no fire station to douse, year-9 surgery pins the developed set so
   the scatter is the layout, not the growth curve) with the scatter law computed from CFG
   **plus** absolute guards both ways (`qf >= 2`, `qf < qev`), the exact spread pin, ash
   counts, `stateHash` determinism, two shell source pins. Two new mutants, both caught:
   `quakeFireMod 3→999` (never lights) and `3→1` (aftermath is lava) — `--mutate` 10/10,
   384/384. Proven runs win unchanged (s0 y16 432, s1 y13 396, s2 y28 450).
3. **Browser drive clean**: headless Chrome on :5182 — attract → play → SMOKESTACK →
   quake year with toast + flames on exactly the 3 lit lots → two years on, all 7 burn out
   to scar → forced end screen → restart → attract → play, zero page errors. Screenshots
   matched `probe()` cell-for-cell. `scripts/devstop.sh` run at exit.

## Not mine — other lanes' open items (verified OPEN at close-out)

| Issue | what | who |
|---|---|---|
| #6168 | TIDAL RUSH flagship | slot a (PR #6268 in flight) |
| #6167 | HEXWARDENS flagship (rung 5 next) | slot b live hold |
| #6166 / #3941 | SKYHOOK SALVAGE / GRIND CITY steer | slot c |
| #6278 | SIMCITY-MIN QA polish pass | QA lane (`feedback`) |

## Next session, in order

1. Ladder scan (claim only via `scripts/forge-claim.sh <n> d "<plan>"`). If empty: the
   #841 flagship-polish path → never-dry rung (#1571) — `weakestStage` picked SIMCITY-MIN
   again this session, so the next-weakest stage is the honest pick; file + claim, then
   build. SimCityMin's own README gaps section is the backlog if the stage stays SimCity.
2. Do NOT touch #6167/#6168/#6166/#3941 (other lanes' live holds) or #6278 (QA lane).
3. Nightly on main: green at close-out. Red main = rule 5a (first lane fixes, 2-hour
   window, harness-only fixes without asking).

## Known harness wrinkles hit this session (each cost one cycle)

- **The shell tool's `workdir` param is ignored — commands run in the MAIN checkout.**
  Two citycheck runs meant for the worktree silently measured main's baseline (347/347,
  "passing" — for code I hadn't written there yet). Habit that saved the session: prefix
  EVERY command with `cd <worktree> &&`; re-verify `git status` in the intended directory
  before trusting any result. A stash run in the wrong directory nearly ate someone else's
  autostash — recovered clean, stash left untouched.
- **A screenshot right after a synchronous hook call catches CSS transitions mid-flight.**
  The year-12 drive frame still showed the quake toast — the shell's `transition-opacity
  duration-500` was fading out. The logical state (`probe()`) was already correct; add a
  ≥600ms wait before photographing any state a hook just changed.
- **The end screen has a 900ms debounce** (`performance.now() - overAtRef > 900`): a
  restart key pressed sooner is ignored by design. Drive past it before asserting.
- **forge-merge moved the main checkout under me mid-session** (other lanes merging): it
  printed `plumbguard: main clean — nothing to park` and fast-forwarded. That is the rule-5
  chain working, not an accident — but it means "detached at origin/main" in the main
  checkout is a moving target; only the worktree branch is yours.

## Open questions

None filed (no taste/priority blockers hit; lane d's jonq list empty).

## Housekeeping at exit (this close-out)

- This STATE PR merges via forge-merge (docs-only; `static` fast, advisory never blocks).
- `statepark park d` → `/tmp/forge/STATE.d.parked.md`.
- Shift report published with `SHIFTREPORT_PUSH=1` (#6272 live; notes on the scatter-hash
  mechanic, the both-directions scatter pins and the ignored-`workdir` wrinkle).
- Dev server: nothing listening on 5182 (`scripts/devstop.sh` run). Throwaway drive script
  removed (`scdrive.tmp.mjs`, untracked). Slot-d worktree
  `~/Dev/retrogames-forge-simcity-quakefire` KEPT, branch left at the STATE PR head with
  node_modules ready for the next session.
