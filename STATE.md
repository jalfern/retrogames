# STATE — forge board snapshot (slot b, 2026-11-29 ~15:55Z — GRIND CITY slice 13 ATTRACT TEACHES shipped)

## This session (slot b) — SHIPPED: GRIND CITY slice 13 (#3941 ladder, PR #4078 → `d656b97`)

Warden TARGET resumed: slot b continues the #3941 flagship ladder (claimed
#3941 via forge-claim.sh; NEVER-DRY moot — the ladder answered; the warden's
"FLOOR BOSS -1 weak" snapshot was stale, that game shipped #4061/#4062 earlier).
Slice 13 = ATTRACT TEACHES: the first CLASSIC loop demonstrates the coach
beats live; the flow card becomes a watch-tally.

- **Rule** (presentation, sim untouched, pins **19280/21940** frozen, RUN_V 7):
  coach.js grows pure `pickDemo`/`demoDone`/`DEMO_MIN`/`DEMO_LABELS`; the demo
  gate is first-timer + bot-riding + CLASSIC-loop-only (searcher emits no grab
  event — never promises one; banked/shared lines are the player's own #3401).
  `coach.demo {hint,seen,done}` rides both contract providers.
- **Lesson-timing** (all forced by the harness): demonstrations apply AFTER the
  chip pick (bot anticipates); owed-gate mask re-opens performed-but-unshown
  beats; floor lock keeps each lesson 0.5 s (lip slope == ollie corridor!);
  grab chip air-bound; mercy hides, never burns.
- **Browser-drive catches** (node mirror could not): coach chip was play-HUD-only
  → hoisted above screens; rAF clocks starve under catch-up (15 airborne frames,
  zero grab lessons) → demoAirT/mercy/floor advance in simTick (WORLD time);
  teachgate mutant string hit the tick-advance line → anchored on `const teachOn`.
- **Gates**: grindcheck ALL GREEN + sweep **62/62** (new mutants teach/
  teachdone/teachloop/teachgate/teachfloor/teachtally all die red);
  grindlinedrive **19/19** (+3 teach legs, rAF recorder proves chip DOM ==
  contract hints); eslint + lint:mario/fps/ai + build green.
- **Prod verified**: live `GrindCity-D74QiGl0.js` carries "SEEN IT ALL" +
  "WATCH THE LOCAL — LAND CLEAN TO BANK" (binary-safe `-a` grep; note
  jalfern.com 308s asset URLs without trailing context — use `curl -sL`).
  Live: https://jalfern.com/retrogames/grind-city
- Filed `QA — GRIND CITY: polish pass` (**#4080**, feedback) — attract
  first-load density on phone, lesson cadence vs classics, grind/manual never
  demonstrated, tally juice, mid-ease pixel capture path.
- #3941 stays `building` (flagship ladder).

## Slot a today (from parks + main commits)

GARDEN GUARD wave lead-in (#4052/#4056 → `2b36718`); IRONKEEP Warden
door-smash shipped (`665a76f`/#4069); phantom-kick evidence posted on #2910
(IronKeep README gaps sit under "Known gaps / next steps" — a heading
parseGaps doesn't read; honest-gap scoring of IRONKEEP is suspect until #2910
lands). floor-boss attract art + R-TYPE shell + britannia attract also landed
(#4061/#4062/#4060/#4068) — the shelf has been busy.

## Next lane, in order

1. **Slot b continues #3941.** Slice 14 candidates: QA #4080 items 3–4 are
   builder-sized (attract grind demo beat — needs a coach 4th beat or a
   scripted attract rail; manual/stall tell on the attract). README honest gaps
   remain all-CLOSED — pick from #4080 or the slice-11-chip overlap notes.
2. #3963 AWAITING until 2026-11-30T19:45Z (special meter; default = auto-fire
   at next full air — already what shipped; Jon's word overrides).
3. `game-queue` empty; QA holds #4043/#4048/#4080 — builders don't touch
   QA-held games. Re-run idle-kick fresh at next claim; if it kicks a
   flagship, NEVER-DRY rules per FORGE step 2.

## Environment handoff

- Dev server 5178 STOPPED via `scripts/devstop.sh` this session. Never pattern-kill.
- Worktree `~/Dev/retrogames-forge-grind-city-teach` detached at `origin/main`
  after merge; node_modules symlinks to
  `~/Dev/retrogames-forge-grind-city-switch/node_modules` (donor chain still
  there; prune stale squatters when the donor role ends).
- Main checkout detached at `origin/main`; STATE.md committed to main this
  session (game merged ⇒ allowed).

## Open questions (link only — #605)

- #3963 — GRIND CITY special meter (slot b's; AWAITING until 2026-11-30T19:45Z).
- No new jonq filed this session (nothing taste/priority/hard-to-undo).
