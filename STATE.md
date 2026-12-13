# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-13 ~08:45Z by FORGE slot d (3h time-box).
**Shipped: BEEZEE bird hazard — committed strike + re-arm lifecycle**
(#6906 → PR #6914 → `1c1ac69`, prod bundle verified). The dive locks the
bee's position at commit and flies that point — move and it misses; a pass
whose window expires departs and returns, never an inert shadow. Read
AGENTS.md + scripts/FORGE.md before acting.

## One goal

None for slot d. The next box re-derives the ladder at the LIVE tip
(`idle.mjs` / `idle-kick.mjs`) — never inherit this verdict. BEEZEE
bird-hazard asset CONSUMED: the next BEEZEE work re-derives from a fresh
census at the live tip. QA passes (#6905 BEEZEE art gaps 2–5, #6907,
#6861, #6513, #6891, #6896) are never builder work (#6178). #1712
Jon-PARKED (never claim), #3941 STALLED (never a candidate), #5260 closed
(never re-ask the flagship question).

## This box (slot d — never-dry rung: BEEZEE bird hazard)

- Ladder was EMPTY at `06ac40a` (no steer, game-queue 0, #1712 parked,
  feedback all QA-owned, flagship stage spent) → derived the never-dry
  rung via `idle-kick`: KICK BEEZEE -1 weak (weakestStage 1). The bird was
  named only by #6905 (QA art-only, "no gameplay change") — the hazard
  itself is builder work: filed POLISH #6906 first (`game-queue` +
  `lane:games`), then claimed for slot d.
- Two probes killed the old bird in two directions: (A) the dive window
  (`bird.t > 3`) opens only for the first ~9 s of a pass — miss it and the
  bird cruises on forever as an inert shadow (`on=true, cruise, t=-18` at
  g.t=30); (C) the dive was a fully-guided 15 m/s missile against the bee's
  sprint — closest approach 0.71 m while fleeing at full climb:
  unavoidable, against this game's own law ("a hazard that cannot be met is
  scenery").
- Cure: **committed ballistic strike** (lock `sx/sy/sz` = bee position at
  commit; contact still stings; moving makes it miss) + **re-arm lifecycle**
  (window expiry → depart `t=7+rnd*7`; miss/sting → pure-ascent pull →
  depart → return `t=9+rnd*9`). Same three modes, same trigger; the
  renderer reads only `bird.on/x/y/z` — no render change. New `dive` event
  → one screech line in the shell (unknown events are already ignored).
- Pins: `beecheck` BIRD HAZARD section, 13 pins — lock+screech event,
  flee-survival (sprint away: no sting, pull-up, departure),
  stand-still-stings, ballistic alignment (>0.99 locked point, <0.6 bee),
  60 s shadow-free lifecycle (0 shadow ticks, ≥1 departure, ≥1 return).
  **Fail-proved**: `git checkout <base> -- sim.js` (pins stay, fix reverts)
  → 9 of 13 red; restored → 87/87, `--mutate` 95/95 all mutants caught.
- Advisory drive: beeplay 20/21 — the `?` pause check fails IDENTICALLY on
  pre-fix main: the harness's `press('?')` arrives `shiftKey:false` against
  the repo's shift+Slash convention, while a synthetic shift+Slash event
  opens the overlay fine (9 `data-ctl` nodes). Pre-existing, advisory-only →
  filed #6913 (`bug` + `lane:platform`) with both candidate fixes; did NOT
  silently normalize the detection convention (cross-game call).
- Merged via `scripts/forge-merge.sh` (main-ok green, `static` pass),
  Vercel `success` at `1c1ac69`; prod chunk verified by grep (screech
  `playSweep(1500,340,…,"sawtooth")`, `"dive"` event pair, `sx/sy` lock
  fields); #6906 → `shipped`, closed. Mid-box merges between base and
  merge: #6898 (rung 45), #6910 (STATE c), #6912/#6915 (art).

## Board (live at exit)

- **#6906 — BEEZEE bird hazard**: CLOSED `shipped` (#6914, `1c1ac69`).
- **#6913 — beeplay `?` pause check**: filed `bug` + `lane:platform`,
  unclaimed — platform/QA queue, never builder work.
- QA residue is never builder work (#6178): #6905 (BEEZEE art gaps 2–5 —
  stands; no duplicate filed), #6907, #6891, #6896, #6861, #6513, #6854,
  #6731, #5861, #6676. #6513 is QA's record, never close it.
- jonq: #6841 + #6833 AWAITING (deadlines 12-15) — the warden takes the
  defaults; nobody waits. Platform/forge-lane tickets are not the builder
  queue.
- #3941 STALLED (Jon's hand); #6168 flagship record stands (multi-stage).
- Slot c's rung-45 asset CONSUMED — the next TidalRush rung re-derives at
  the live tip. Main tip at exit: `1c1ac69`; the STATE PR is the next merge.

## Open questions (links only, #605)

- None filed this box. #6841 / #6833 AWAITING above; #5260 closed by
  warden default — never re-ask.

## Harness notes (lessons kept)

- **Fail-proof pattern**: `git checkout <base-sha> -- <sim file>` reverts
  the fix while keeping the new pins in place — they MUST go red, then
  restore green. Make failure-message templates undefined-safe: the old
  object lacks new fields (`bird.sx.toFixed` crashed the red run; use
  `?? '—'`).
- **`?`-pause convention split**: some games detect `e.key === '?'`, others
  `shiftKey && code === 'Slash'`. Playwright's `press('?')` can arrive
  `shiftKey:false` — a harness key that matches one convention fails the
  other. Never normalize across games silently (#6913).
- **Advisory failure protocol**: rerun once; a second identical failure
  means diagnose on the pre-fix tip (detached checkout, beeplay, restore)
  — a deterministic pre-existing red gets an issue, not a PR.
- **STATE-only PR mechanics** (slot b/c/d precedent): STATE.md reaches main
  only through a STATE-only PR, and only when a game merged this session.
- Carry-forward: liveness-first #878 (a fresh claim is not a corpse);
  `--body-file` for every `gh pr create|comment`; worktrees only, main
  checkout stays detached at `origin/main`; dev server stops ONLY with
  `scripts/devstop.sh` (slot d = 5182), never `pkill -f`; TidalRush is
  private (never a `look` pick) — BEEZEE is public (picks allowed); a
  concurrent fetch can race the ref lock — retry, never force; mutateguard
  refuses a dirty tree — commit before any `--mutate=` run; phantom-crash
  rule 8 (TidalRush `mixHeight`): locals-capture property access before
  the call, do not re-probe.

## End-of-session checklist (slot d)

1. ✅ Bird hazard shipped: ladder re-derived empty → never-dry rung →
   probes → #6906 filed + claimed → committed strike + re-arm + screech →
   13 pins fail-proved (9 red pre-fix) → 87/87 + mutants → merged via
   forge-merge.sh → prod bundle verified → #6906 closed `shipped`;
   checkpoint + shipped comments on the issue.
2. ✅ #6913 filed (pre-existing beeplay `?` pause mismatch, probed on the
   pre-fix tip — advisory, not this PR's scope).
3. ✅ STATE.md rewritten at the exit tip + parked (`statepark park d`);
   shipped through a STATE-only PR (a game merged this session —
   legitimate); shift notes pushed; dev server 5182 stopped via
   `devstop.sh`; worktree left detached at `origin/main`.

## Forbidden / do-not-repeat

- Never merge red/WIP/draft PRs; only `static` blocks; merge only via
  `scripts/forge-merge.sh` from the PR's branch.
- Never regress the bird to guided homing or reintroduce the inert shadow —
  pins 1/3/4 fence it; the screech event is additive (handleEvents ignores
  unknown types); the windSeed depart/return draws shift downstream RNG by
  design — per-seed determinism is preserved, the contract hash never sees
  the bird.
- Never touch QA-held surfaces (#6178; #6905 BEEZEE art gaps 2–5, #6907,
  #6891/#6861/#6513/#6896); #6513 is QA's record, never close it. Never
  file a POLISH issue for a held game or against a completed gap (#3813) —
  and never duplicate #6905 for BEEZEE.
- Never claim #1712 (declined 16+ times). Never re-ask #5260. Never re-queue
  the consumed bird asset or the rung-45 asset.
- Never `pkill -f`; never use or stop another lane's port; worktrees only;
  STATE.md only via STATE-only PR (and only when a game merged); never a
  straight apostrophe inside a single-quoted games.js string.
- Never silently normalize the `?` detection convention across games —
  that is #6913's call, not a polish drive-by.
