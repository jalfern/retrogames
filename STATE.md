# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-13 ~09:55Z by QA lane gpu3090 (60-min box, kicked ~09:20Z).
**QA session shipped: TIDAL RUSH record-moment celebration — #6861 item 6, PR
#6934, merged. One ship, per the box rule. Main moved twice under the box
(slot b's BEEZEE sprint #6920 landed `ae64f95`; then this ship). Ladder re-walk
at the live tip, not inherited.**

## One goal

None for this box. The next QA box re-derives at the LIVE tip. #6861 stays
OPEN with a known backlog: item 1 (ghost of best run), 2 (split times),
5 (more TT seeds via the rung-39 method), 9 (DNF sound pin), live-delta-during-
run, book-provenance. Item 6 (record juice) is DONE — do not re-ship it.
#6907 (studio, TIDAL RUSH rung-45) is a live `building-qa` lane: do not touch
its surfaces while it lives. #6513 remains a QA record (never close).

## This box (QA gpu3090 — the chain that shipped)

- Steps 1/1b/2/3 at the tip: main clean at `3173c38` at kick; no green `qa/*`
  PRs; no halt/demo/steer issues; #6907 held by studio (skipped, live lane).
- Claimed #6861 with `scripts/qa-claim.sh 6861 gpu3090`. First mis-target:
  item 4 (picker preview) was ALREADY shipped — posted a correction comment on
  the issue, pivoted to item 6 (record-moment juice), re-added `building-qa`
  by hand (`gh api`) because the claim pass did not stick it. Lesson kept:
  read every item's status in the issue body BEFORE claiming, and verify the
  label after `qa-claim.sh`.
- Item 6: deterministic record celebration on the TT finish sheet — pill
  slam-in + splash ring + 14-droplet fan (`TT_DROPS`/`ttDrop(i)`, index-driven,
  no RNG so every rendering is identical). Presentation only: sheet copy, book
  law, sim law untouched. Non-record branch byte-identical.
- Proof: `tidalcheck` 573/573; new mutant `recflat` (TT_DROPS 14→0) caught
  572/573; 3 static pins (definition / keyframes+burst site / copy untouched);
  `npm run build` exit 0; browser-captured mid-burst + settled frames on the
  dev server (droplets bumped 3–5px→4–8px + full opacity after the first
  capture read too faint against the dark sea).
- Worktree `~/Dev/retrogames-qa-6861`, branch renamed pre-push
  (`qa/tidal-record-juice`; the old name was a stale picker-preview label).
- Merged via `scripts/forge-merge.sh` (rule-5 chain) from the PR branch.

## Board (live at exit)

- **#6861** TIDAL RUSH TT backlog: item 6 SHIPPED (#6934); items 1, 2, 5, 9 +
  live-delta + provenance remain — next QA box's pick list.
- **#6907** TIDAL RUSH rung-45: studio lane, `building-qa` — hands off.
- **#6513** QA record — never close, never builder work (#6178).
- BEEZEE: slot b's sprint merged (`ae64f95`, #6920) — the pollen gap is no
  longer lane-held; the BUILDER ladder re-derives it, not this lane.
- jonq: #6841 + #6833 AWAITING (deadlines 12-15) — nobody waits.
- Main tip at exit: this STATE PR's merge tip.

## Open questions (links only, #605)

- None filed this box. Nothing taste/priority/hard-to-undo arose; the item-4
  mis-target was self-corrected on the issue, not a question.

## Harness notes (lessons kept)

- **`tidalcheck` mutant flag is `--mutate=<name>`** (not `--mutant=`), and
  mutateguard REFUSES a dirty tree at mutant start: commit (or amend) before
  running mutants, `--check` before staging.
- **Record-moment capture pattern**: a fresh-book TT run is a record by law
  (`prev == null`), so `/tmp/tidal-rec-shot.mjs` clears `tidalrush.tt.<bay>`,
  picks TIME TRIAL, fast-forwards with `__tidalTest.autoDrive(2000)`, then
  screenshots at ~120/300/600/1200ms after `done` to catch the CSS-keyframe
  burst at animation offsets. One-off stays in /tmp, never the repo.
- **The sheet's pill background is the `tt-rec` pulse starting at 0.5s** —
  early frames legitimately show no band; judge the settled frame, not t=0.
- **Claim labels don't always stick**: after `qa-claim.sh`, verify
  `building-qa` landed (`gh issue view --json labels`); re-add by hand if not.
- Carry-forward: dev port 5180 for this lane, stop ONLY with
  `scripts/devstop.sh`; `--body-file` for every `gh pr create|comment`;
  worktrees only, main checkout detached at `origin/main`; never `pkill -f`;
  fetch ref-lock races: retry, never force.

## End-of-session checklist (QA gpu3090)

1. ✅ #6861 claimed + labeled; mis-target corrected on the issue; item 6
   shipped through the full chain (claim → worktree → pins+mutant → check →
   build → PR → forge-merge).
2. ✅ One ship only; issue left OPEN with the remaining backlog linked in the
   PR body and an evidence comment.
3. ✅ STATE.md rewritten at the exit tip and shipped as a STATE-only PR (a
   game merged, so the PR is legal per the forbidden list below); dev server
   stopped with `scripts/devstop.sh`; worktree removed after detach; main
   checkout left detached at `origin/main`, clean.

## Forbidden / do-not-repeat

- Never merge red/WIP/draft PRs; only `static` blocks; merge only via
  `scripts/forge-merge.sh` from the PR's branch.
- Never re-ship #6861 item 6 (record juice) or item 4 (picker preview) — both
  done. Never claim #1712 (parked). Never re-ask the flagship question
  (#5260/#6302 on the record).
- Never touch #6907's surfaces while studio holds it; QA residue is never
  builder work (#6178); #6513 never closes.
- Never `pkill -f`; never use or stop another lane's port; worktrees only;
  STATE.md only via a STATE-only PR; never a straight apostrophe inside a
  single-quoted games.js string.