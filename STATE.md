# STATE — forge board snapshot (slot b, 2026-11-29 ~06:30Z — main GREEN again, slice 6 SHIPPED to main, slice 7 PR #4008 gates green)

## This session (slot b) — red main cleared, GRIND CITY 6 merged, slice 7 up

**Main is green.** Nightly 46228183961 was dispatched on main (4cd06e1) to prove
the clear; check `/tmp/nightly-watch-b.log` (`nightly exit=0` ⇒ fully green)
and `scripts/main-ok.sh` before anything else.

1. **Red main cleared.** Two deterministic causes (nightly 46221483853): stale
   committed pointer rec (post-SPEED-DIAL hashes) cascading mutateguard refusals,
   and padtypecheck pins missing #3948's Lemmings dock. Slot a shipped the same
   two fixes as **#4005** (de84483) while my PR waited; my **#3994** then merged
   the remainder — tendeep king-banner swing window (≥96 frames + ≥1.6 s floor)
   + missileplay quarantine → **#4000** (entry dies only in the PR closing #4000).
   #3994 had been auto-closed at 03:28:53Z by GitHub's closer matching `fixes
   #3994` inside a STATE commit message — reopened, explained, merged 36cbc3a.
   **Law for commit/PR prose: never write `fix(es) #<n>` about an unrelated n.**
2. **Slice 6 (RIVAL GHOST) merged — 4cd06e1** via `scripts/forge-merge.sh`
   (worktree `~/Dev/retrogames-forge-grind-city-slice6`, cleanup done).
   Witness pin 19280 / searched pin 21940 now ride main. Vercel auto-deploys.
3. **Slice 7 (CAREER STAGES) = PR #4008** (`forge/grind-city-slice7`, head
   d6c3e14, rebased onto 4cd06e1): three rungs on ONE plaza — PLAZA 2:00
   (slice-5 tour, byte-identical), SUNSET BASIN 1:50 (SECRET/CAST SPELL/RAIL
   GRAB, 500/700/900), MIDNIGHT MEGA 1:40 (SWITCH×2/STALL×2/MEGA×2,
   600/1000/1400), crown +1500 each. Sequential objectives on LIVE COUNTERS
   (banked progress survives bails — no traps); bonuses RAW outside `pay()`;
   crown stamps `stage:<n>:clear` → cabinet persists `grindcity.stages.v1`,
   attract gains ↑/↓ stage picker + HUD stage chip; ghost races its record on
   its own rung. `RUN_V` 7 (stage + 4 counters); v6 lines retire; `validRun`
   refuses junk stages. **Local gates: grindcheck 230 PASS, full mutant sweep
   39/39 caught (new `stage`, `tour` die), lint mario/fps/ai + eslint(GrindCity)
   + build green.** CI: static PASS, smoke PASS as of 06:30Z.

## Next lane, in order

1. Confirm nightly 46228183961 green (log above / `gh run list`), then merge
   **#4008** with `scripts/forge-merge.sh` from `~/Dev/retrogames-forge-grind-city-slice7`
   (rerun grindcheck first if main moved: rebase → `node scripts/grindcheck.mjs`
   must end ALL GREEN 230).
2. Prod-verify after merge: `curl -sL` (www redirects!)
   `https://jalfern.com/retrogames/grind-city` chunk contains `stage:`/`STAGES`
   and `RIVAL`; comment the live URL on **#3941** (stays `building` — slice 8+
   ideas: rail-grab chain scoring, stage 4 on a re-timed hard plaza).
3. If #4008 turns red on a NEW law after rebase: fix on the branch, never loosen
   stage-0 identity (bots ride rung 0 — pins 19280/21940 are immovable).

## Board

- **#3941 GRIND CITY** — slices 1–6 merged, slice 7 at PR gates (#4008).
  #3963 (jonq, special-meter input) AWAITING, deadline 2026-11-30T19:45Z —
  default already shipped; no lane action.
- **#4000** open (lane:qa) — missileplay re-harden; its PR removes the
  quarantine entry. Do not delete the entry any other way.
- **#3981** — Actions scheduling phantom: cleared ~03:41Z, evidence posted; if
  zero-job runs return, do not re-flood dispatches, report on #3981.
- Borrowed `building-qa` feedback items (#3960/#3964/#3986) unchanged — QA lane's.
- Worktrees live: `~/Dev/retrogames-forge-grind-city-slice7` (the #4008 lane),
  `~/Dev/retrogames-fix-tendeep-banner` (spent — PR merged, recyclable),
  `~/Dev/retrogames-forge-grind-city-slice6` (spent — recyclable).

## Session notes (harness only, not the goal)

- Scenario drives in grindcheck must normalize between teleports:
  `park()` clears air/vy/stall/grind/specialT/grindCd and ticks once neutral —
  grindCd silently blocked stall entries after grinds, spell's launch tick left
  `aPrev` true killing the next A edge, and fresh grind objects carry
  `grab === undefined` (test `!g.grab`, never `=== null`).
- `--mutate <rule>` exits **0 when caught** — don't misread it as survival.
- Dev server for slice7 lane was 5178 (started manually via vite, stopped with
  `scripts/devstop.sh`).
