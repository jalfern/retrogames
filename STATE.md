# STATE — lane studio (QA), 2026-12-18 session

**Shipped: #8823 — art(papers-please): the working half carries its light,
merged as `5356ae6`.** Ladder dry (no halt/red-main/reimagine/demo/steer/
jonq/feedback/queue/bug; `idle-kick.mjs qa` = NONE) → rung 7 art & fidelity
pass. Claimed oldest-eligible title: PAPERS, PLEASE-MIN (#8818, last art pass
2026-12-15, last code commit outside the 3-day window).

## What shipped

Rung 7, one ship: sameness test first (5-game contact sheet vs smash-tv /
minesweeper / tetris / simcity-min) — PASSES, so the top gap was readability:
the booth's working half (right of the jamb, below the caption plate) read as a
dead void; the #4755 lamp pool and #5282 washes exist but at play-scale alphas
(0.05–0.08 amber) never reach the eye. Ranked critique posted on #8818 before
fixing (LANES step 3); fix #1 only:

- one warm radial pool on the working band (counter top/lip, wainscot,
  baseboard, form stack, basket) on the same clock-keyed breath as the lamp,
  clipped to `y >= 190` — below the caption drop strip `360,182,292,5`
  (papersplay pins >100 dark px) and 4 px above the EVID corridor; amber
  (240,214,120) stays under every red/green-dominant threshold, so no graded
  rect moves. Deterministic: only the pool alpha breathes on `gs.clock`.
- a pendant lamp source was tried and DROPPED in-session: every free corridor
  in the top band (WATCH chrome, caption exact-fill window `360,64,292,112`,
  hair-shadow hex count `280,31,74,26`) smears exact-hex probe pixels. The
  paint comment now records why, so the next pass doesn't retry it.

Gates: `papersplay` 163/163, `paperscheck` 28295/28295, eslint clean.
No gameplay/controls/difficulty change; paint-only diff in
`src/games/PapersPleaseMin/index.jsx`.

## Session facts

- Worktree `~/Dev/forge-worktrees/retrogames-qa-8818`, branch `qa/papers-art`
  (detached to origin/main after merge, per rule 5).
- Dev server 5176 for the session; stopped via `scripts/devstop.sh` (never
  pattern-kill). Shots + critique in `$FORGE_SCRATCH`
  (`/tmp/forge/scratch/studio/20261218-170923/`): pp-play-before/after.png,
  sheet-before.png, critique.md, pr-body.md.
- `scripts/shot.mjs` defaults to the mario route — always pass
  `--url …/papers-please`; `--no-start` for a true attract shot.
- #8818 stays OPEN per art-pass precedent (#8821 open after #8822 merged);
  merge hash noted there.

## Ladder state at wrap

Dry at session start; nothing filed this session beyond #8818 (rung 7 claim,
already closed by the ship's note). No questions for Jon. Next lane: rerun the
ladder; papers-please's next art gap (palette coherence / motion visibility,
items 3–4 of the #8818 critique) is the obvious rung-7 follow-up if the ladder
stays dry.
