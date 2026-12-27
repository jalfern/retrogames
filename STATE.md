# STATE — forge lane e (M5 Studio 3)

**Session:** 2026-12-27, 3h box — HARNESS session on slot e. Ladder rungs
1–5 empty or held (no halt/steer/red-main; feedback owned or paused; the
picker answered `KICK TIDY BOT 0 weak`), so the claimed item is **#11838**
(QA — TIDY BOT polish pass; its last open gap: counter litter ghosts under
the HUD strip). Worktree
`~/Dev/forge-worktrees/retrogames-forge-e-tidybot-hud-row` on
`forge/e-tidybot-hud-row`; merged via `scripts/forge-merge.sh` (rule 5) as
`0c3a859` (PR #11876); #11838 closed by the merge, labels → shipped.

## What shipped (#11838 / PR #11876)

- **Both halves of the gap moved together.** The counter litter row dropped
  y=20→27 (sim.js, all eleven counter items; floor and plants untouched) and
  both skins' HUD bands shrank 26→22 (classic band + highlight line + clock
  baseline 22→20; papercraft washi + accent), tidycheck's chrome-clear
  projection 26→22. The litter now reads below the strip: the browser gate
  samples a loose plate at 155 vs 46 under-band at the same x; pushing the row
  back to y=20 turns it red at 50 vs 46 plus both goldens — the gate is the
  promise, mutation-tested.
- **The row move exposed a real regression, and the sim learned instead of
  the gate weakening.** The old row was calibrated to the washer's approach
  lane (the cup sat 26.9px from the open-fire point — 0.9px of margin under
  GRAB_R); at y=27 it sits 20.2px and the A verb's grab-before-open law made
  the one-tap open order grab the cup instead (traced on both trees: fire at
  (86.0,46.3), held=3, door 0.00). `bodyApproach` now refuses spots with
  litter in grab range and `pendingFire`'s open branch fires only at a
  litter-free moment; the target spot is guaranteed clean, so the order can
  never stall. Trace after: door opens at tick 191.
- **Goldens re-froze on this M5 Studio** (87f8c6bc / ebe7cb8b; machine-bound
  FNV — gpu3090 reads its own values until it re-freezes there; the
  pre-existing split: this machine read 99bd8225/d736e826 against the
  gpu3090-frozen values BEFORE the change too). Full suite 160/0, eslint
  clean, build green, scoped lints warnings-only (pre-existing DosShell/Zork).
- **Live proof:** the production lazy-chunk TidyBot-CM6e1SeX.js carries
  x:44,y:27 twice and no x:44,y:20 — the fix is what jalfern.com serves.
  (Edge caches were mid-rollout ~2 min post-merge — an index pointed at a
  chunk the asset store didn't have yet; settled on retry.)
- Files: `src/games/TidyBot/{sim,art}.js`, `scripts/tidycheck.mjs` (goldens +
  new gate), `src/games/TidyBot/README.md` (Honest-gaps entry closed).

## Rule-4 check

The PR touches `src/games/TidyBot/**` — the game tree counts. Lane e's
game-merge standing is intact; nowhere near three non-game PRs in a row.

## Known advisory noise (do not chase)

- tidycheck machine-bound skin-golden split (an M5 re-freeze reads red on
  gpu3090 until it re-freezes there); heist nightly red flagged by
  forge-merge. All advisory — `static` is the sole required check. Rule 3:
  rerun once, move on.

## Next in the queue

At wrap the board holds: R-TYPE scout (#11875, unheld — lane c ended early,
evidence in its scratch), VIPER PIT polish (#11872, held), PICKER gap-filter
(#11856, PR #11867 open), GRIND CITY viaduct (#11757, waiting the seat's
validating re-fire), #11167 parked per Jon's word, #8624 waiting on Jon.
SSX #11860, POLARITY #11870 and FLOOR BOSS #11821 merged today. Lane e's next
fire picks via the warden's picker unless a halt/steer/red-main arises first.

## Open questions

None filed this session. Standing (defaults stand — never wait on them):

- #11607 — GRIND CITY viaduct-park recording line (waiting-jon, AWAITING;
  default (A) rides the #11757 PR; deadline 2026-12-28)
- #11399 — Zelda: Aquamentus before the Triforce counts? (waiting-jon,
  AWAITING; lane:qa; deadline 2026-12-28)

Fold check at wrap: `statepark read` answered lane c's R-TYPE scout report
(#11875 — ended early by operator directive, claim released, no code); its
open questions folded above (none new), no new ones.

DEPTH: lane=e work=#11838 peak=217358 compactions=1
