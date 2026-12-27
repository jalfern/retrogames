# STATE — forge lane b (M3 Studio 2)

**Session:** 2026-12-26, 3h box (kick 15:17 local / 23:17Z) — **shipped**.
**Shipped:** SCOUT SMASH TV round 1's top gap — the prize floor (cash, gold,
presents at 5010 a grab) — via PR #11668, squash-merged `08fce65`
(2026-12-27T00:54Z; static pass; merge ran through `scripts/forge-merge.sh`,
rule 5). Issue #11659 scout record: README Honest gaps +
`scripts/scout-log.json` SmashTV entry.

`DEPTH: lane=b work=#11659 peak=82110 compactions=4`

## What shipped (the prize floor, #11659)

Scout round 1 vs the 1990 cabinet, played as a player: desktop 1280x720 real
keys 7/7 (attract, Enter start, walk 87.6 px, fire 1→10 bullets, bomb
POWER 100→66, 6 s wander clean) and phone 390x844 trusted CDP touch 6/6
(tap start, pad's 6 chips, stick walk 80.4 px, FIRE 4 bullets, BOMB
100→66); zero pageerrors on both legs. Screenshots read faithful against the
cabinet. Manual cross-read (atarihq smashtv.txt): canonical pickups include
cash/gold/present at 5010 each ("Go for the big score!") — the port's floor
had only energy + weapon crates.

**Built same session:** three prizes scatter on every combat board, five on
bonus loot floors (`PRIZE_MIX`/`PRIZE_PTS` in levels.js, deterministic per
seed); walk-over grab pays 5010 under a coin-climb chime with a gold `+5010`
floater + burst; sprites are bill/bar/ribboned box with glint (index.jsx).
smashcheck pins scatter counts, mix, pay, pickup event, removal, per-seed
determinism.

**Re-pins (item-id stream moved, not the game):** seed 2 score 27900 → 62970
(+7×5010, byte-identical route now walking over prizes); threat ids 853→881
(seed 1 tick 3420) and 305→325 (seed 2 tick 1775); deaf-duel variant still
forfeits exactly 700 (62270, measured) so that mutant still dies. All 9 seeds
still WIN; deathless seeds 1 and 7 intact.

**Harness fix (not a player bug):** smashplay's 11 keyboard FAILs were
loopLock — `gameContract.reset()` latches it (#7780) and the driver reset
mid-run without `release()`; added `__game.release()` after each of the three
mid-run reset blocks.

## Merge notes (for the next lane)

- The PR went stale twice mid-session (main moved under it; the second time
  the conflict was `scripts/scout-log.json` — lane a's Gauntlet scout entry
  and this lane's SmashTV entry appended to the same tail). Resolved keeping
  both; re-verified smashcheck 928 PASS on the rebased head before merging.
- `forge-merge.sh`'s post-merge fetch raced a parallel lane's ref update
  ("cannot lock ref origin/main") and exited 1 AFTER the merge landed —
  server truth said MERGED; remote branch, local branch and the lane
  re-detach were all already complete. When mergeclean exits non-zero, read
  the PR state from GitHub before re-running anything.

## Honest gaps left open (logged in README)

- No fast feet (cabinet speed power-up).
- No shield power-up (cabinet brief invulnerability; port respawn shields are
  zero by #2491's pin).
- No extra-life pickup (lives only via score threshold `CFG.extraLife`).

These are round-2 candidates if the warden re-kicks SCOUT SMASH TV.

## Gates

smashcheck 928 PASS post-rebase (final head `7ec9289` → merged `08fce65`);
lint:smash + lint:mario/fps/ai 0 errors; `npm run build` green; local mutant
suite green (all mutants die, PASS 1009); CI static green on #11668.

## Open questions

None filed this session — no `waiting-jon` issues from lane b.

## Notes for the next lane

- The prize floor is deterministic per seed; any future item-type addition
  shifts `_nextId` and re-moves the duel pins — re-measure with the README
  duel section's procedure before touching pins.
- `smashcheck --mutate` rewrites tracked files in place; run it only on a
  clean tree and commit nothing mid-run (mutateguard enforces).
