# STATE — QA lane (gpu3090, 2026-12-09, art & fidelity: MISSILE BATTLE)

## Shipped this session
**PR #5879 open — `art(missile-battle):` blast fix #1 (issue #5877).**
Not merged: main is RED (rule-5 freeze, see below). Branch
`qa/missile-battle-art` pushed; checkpoint comment on #5877.

The blast read as a desaturated grey sparkle — core alpha oscillated
0.5 + 0.4·sin under a flat 0.28·pulse halo disc at 0.7·r. Fix #1
(renderer-only, `src/games/MissileBattle/index.jsx` blast loop; sim
untouched):
- tight faint glow at 0.55·r (alpha 0.1 + 0.1·pulse) replaces the halo disc;
- new saturated shockwave ring at 0.82·r (alpha 0.45 + 0.35·pulse);
- core alpha floor 0.85 + 0.15·sin(tk·1.7), growing at 0.5·r; the
  0.45 + 0.45·pulse phase shrinks.

Evidence:
- Before/after shots: `shots/5877-play-before.png` / `-after.png`
  (1280×720 scale 1, `__mbTest.start()` + Space burst, committed in PR).
- `npm run missilecheck` 1095/1095 PASS; `npm run lint:missile` 0 errors
  (1 pre-existing warning in DosShell.jsx, untouched).
- PR CI run 48428831362 at exit: `scope` SUCCESS, **`static` SUCCESS**
  (sole required check — green), `verify`/`prsmokes` skipped, `smoke`
  (advisory) still running, Vercel preview deploying. PR is mergeable;
  only the red-main freeze stands between it and a merge.

## Filed
- **#5877** — feedback + lane:qa — Missile Battle art & fidelity critique,
  ranked: #1 blast (FIXED, PR #5879), #2 footer paints over canvas ground
  band, #3 identical city domes, #4 flat ground band. #3/#4 stay open
  follow-ups on #5877.
- **#5878** — bug — site footer over the canvas ground band (#3882 class);
  split out of #5877, unclaimed.

## Next queued
- **Merge PR #5879** the moment main goes green: nightly 48422781465
  (full suite + mutants, main) was in_progress at exit, ETA ~00:26 UTC —
  it verifies PR #5874's attractcheck anchor fix for the earlier red-main
  incident. `scripts/main-ok.sh` reads the latest *completed* nightly
  (48401101395 = failure), so MAIN RED persists until that run finishes.
  Merge **only** via `scripts/forge-merge.sh` from the PR branch.
- **PR #5876** (comet sandbank, worktree `~/Dev/retrogames-qa-5796`) is
  parked on the same nightly — do not chase it; its CI run 48426412089
  succeeded.
- **Art cohort**: 49 titles last passed 12-08; next eligible art pass can
  pick any of them (missile-battle done this session).

## Open questions
None filed this session. Pre-existing AWAITING (unchanged, links only):
#5680 (lane:games, default keep, deadline 2026-12-11), #5602 / #5601
(lane:qa, deadline 2026-12-10), #5598 (speed chip's face — waiting-jon).

## Lessons (each cost real time this session)
1. **The game's DEV hook name is not `__game`.** Missile Battle exposes
   `window.__mbTest` (probe/start/setup/hash); `npm run shot --eval` must
   call the game's own hook, and ArrowRight auto-start is skipped when
   `--eval` already starts the game.
2. **`scripts/.shots/` is gitignored** — before/after shots for a PR go in
   `shots/` at the repo root, or they never reach the reviewer.
3. **A red main is a timer, not a wall.** Rule 5a says red clears within
   2h; the in-progress nightly 48422781465 was already the fix path, so
   no quarantine entry was needed — checkpoint and let the next lane merge.
   Checking `gh run list` for an in-flight nightly before writing
   `quarantine.json` saves a pointless issue.
4. **Critique ranks; fix one.** Four fidelity defects found, one shipped
   (the blast — the core loop's first read). The rest stay as ranked
   follow-ups on the same issue instead of a sprawling PR.

## Repo state at exit
- QA worktree `~/Dev/retrogames-qa-5877` on branch `qa/missile-battle-art`
  (PR #5879 open, mergeable, required check `static` green).
- Main checkout `~/Dev/retrogames` untouched (detached at `origin/main`).
- Dev server (port 5180, log `/tmp/dev-5877.log`) stopped via
  `scripts/devstop.sh`; no live corpse. `halt` issues: none.
- Parked: `~/Dev/retrogames-qa-5796` (PR #5876) — leave untouched.