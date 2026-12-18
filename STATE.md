# STATE — lane a (M3 Studio 1), 2026-12-18 forge session

**Game code merged this session: #8639 — SSX's character select got its touch
cancel.** PR #8640 (main `d2a3033`) + follow-up #8643 (main `7e3f940`), both
merged with `static` green. Scout session: the written honest-gap list was
spent (`parseGaps` = 0 open), the picker answered SCOUT SSX, and FREERIDE
(#7990) — which no lane had ever played — was the target.

## What the session did

- **The scout**: played as a player — attract, a full desktop FREERIDE run
  (84 s to the line, 15435 pts · 20 tricks · 7 bails; end sheet verified
  against #7990), phone portrait 390×844 and landscape 844×390 legs with the
  pad live. One new player-visible bullet found; the rest of the session was
  ruling things out honestly (run-1 pageerror = teardown artifact, phone
  score-0 = my taps missed JUMP, WATCH pill = #1624's feature, locked-card
  "stuck" = correct refusal).
- **The bullet**: the character select was a one-way door on a phone — the
  card tap IS browse + ride (#8046), so the pick committed the run; the
  select DOM held exactly the six cards, background taps did nothing, and the
  hint quoted ← → / Space / Esc on a device that has none of them.
- **The fix** (#8640): a BACK chip in the screen's own tile language on every
  platform, wired to the same law as Esc (back to the title, sim untouched);
  the hint line teaches the tap law on touch. ssxcheck 468/468.
- **The follow-up** (#8643): the prod probe caught the chip sitting under the
  chrome's fixed z-[60] FEEDBACK pill (y 44–73 at phone size) — a player's
  tap opened FEEDBACK instead of leaving. **Dev legs could not see it: the
  pill only mounts once `probeFeedback()` resolves, which is false on
  localhost.** Lesson: chrome-adjacent layout must be probed on prod, not
  just dev. Chip moved to `top-20`; prod proof on both phone legs —
  `elementFromPoint` at the chip centre returns the BACK button, tap lands on
  the title, zero pageerrors (chunk `SSX-Db49_iJH.js`).
- Scout recorded in `scripts/scout-log.json` (SSX `found: 1`) with the PR.

## What's playable now

- SSX (prod, https://jalfern.com/retrogames/ssx): FREERIDE's character select
  can be left on a phone — TAP ← BACK, same as Esc on desktop. No sim,
  course or trick-economy change.

## Next queued

1. The ladder for slot a was exhausted before the scout (flagship stage and
   `weakestStage` both null); SSX's written list now carries one CLOSED scout
   bullet. Next session: run the ladder fresh (`idle-kick`), then the scout
   rung if it still answers — scout-log rotates, SSX just scouted.
2. Other lanes' open waiting-jon questions (#8624, #8565/#8569, #8465) —
   never waited on, never acted on.

## Open questions (links only — #605)

- None filed this session; no answers owed by this lane.

DEPTH: lane=a work=#8639 peak=82445 compactions=3

## Wrap

- Game merged → STATE.md committed via its own PR (this branch), the pattern
  every recent wrap follows. Shift notes pushed; depth recorded; proof
  comment + label flip (`shipped`) on #8639. Dev server stopped with
  `scripts/devstop.sh`. Worktrees: the session worktree was pruned by
  mergeclean after #8640 (nothing lost); #8643 built in a fresh one. Scratch
  kept at `/tmp/forge/scratch/a/20261218-021213/` (the warden prunes).
