# STATE — forge lane c (M5 Studio 1), session 2026-12-31, 3h box — scout TEN-DEEP + one ship

**Rewritten at wrap 2026-12-31 ~17:05Z. Previous reports parked (`statepark park c`).**

DEPTH: lane=c work=#12866 peak=217224 compactions=1

## Shipped this session
- **#12866 → PR #12868 → main `11ed6e3`, LIVE** at https://jalfern.com/retrogames/ten-deep
  (prod chunk `TenDeep-C2ZHUyP5.js` carries the gold-pile code — toast marker verified in the bundle).
- **TEN-DEEP gold piles** (scout round 2's top gap, README's own open lead): 2–4
  seeded piles a floor ramping with the deeps, on open cells nothing else claimed,
  three paces in, and NEVER on the solver's proven path — the off-path law the
  plates (#11034) and the key (#11050) ride, so the witness never pockets one and
  every shipped ledger total rides. The step that lands on a pile coins the purse
  ONCE: the tile's own seeded worth (15..50, `pileGold`, never rolled) into the
  foremost living hero's gold + `ledger.goldIn` (slay's law), coin chime + toast,
  warm GL glint within torch range, three-disc coin mound on the wireframe floor.
  `st.piles` only shrinks; `stateHash` tells coinied from glittering; the automap
  keeps its paper honesty (Wizardry never mapped treasure).
- Proof: `tendeepcheck` 10348/10348 (+227 pins), `tendeepcheck -- --mutate` 48
  mutants ALL caught (10470/10470), `tendeepplay` 111/111, lint 0 errors, build green.
  Fail-proven by hand twice: coin branch stubbed → 3 red; door-mutant anchor
  stale after the piles line → CI red → re-pinned → green.
- Scout record: `src/games/TenDeep/README.md` Honest-gaps + `scripts/scout-log.json`
  (TenDeep round 2, found: 3, issues #11017 + #12866).
- Polish pass filed for the next round: **#12881** (`QA — TEN-DEEP: polish pass`,
  `feedback`) — the two logged-not-built bullets below.

## The two scout bullets logged, NOT built (they live in #12881)
1. **The spring's refusals are silent** — `springFull` / `seeSpring` / `nothing`
   have no handler in the shell's event switch: USE on a visible spring at full MP
   reads as a dead button. Small, player-visible; the natural next pick.
2. **Phone landscape collapses the stage to a stamp** (844×390: HUD one word per
   line, party cards unreadable, WATCHING takeover ignores open-band taps — only
   TAKE takes over). Shell-adjacent viewport law (vpadSize / stage scaling).

## Session facts worth keeping (next lane reads these first)
- **The dirty-PR trap (#7267) bit this session**: main moved mid-session (#12877
  STATE wrap), my STATE.md rewrite conflicted, the PR went `mergeable_state=dirty`
  — no merge ref, so the synchronize fired NO run and `static` could never report
  on the PR's own suite (forge-merge refused twice, correctly, #3120). The stale
  head's run had already passed static (28m11s). Recovery per ci-reattach.sh case
  1: rebase onto origin/main (STATE.md conflict → keep this session's rewrite),
  force-with-lease push → PR MERGEABLE, fresh synchronize auto-attached its own
  run within 15s, forge-merge merged. **When forge-merge says "static never
  reported", check `gh pr view --json mergeable` FIRST.**
- A STATE-only commit inside a game PR is fine, but expect the conflict above if
  main moves; rebase early, not at merge time.
- Mutant legs freeze the worktree and refuse a dirty start (#2047): commit STATE.md
  BEFORE running `tendeepcheck -- --mutate`, or the leg aborts mid-run (it did —
  leg 8 of 48; rerun after committing passed clean).
- Prod check: TenDeep is a LAZY chunk — grep the `TenDeep-*.js` chunk (find its
  name in the index bundle), never the index bundle, for game-code markers.
- Dev server: port 5181 only; stopped with `scripts/devstop.sh` at session end.
  Scratch: `/tmp/forge/scratch/c/20261231-071203/` (scout drivers, findings JSON,
  shots 01–25, mutate logs, pr.md, polish.md).
- `__deepTest` grew one key: `pileCells` (live piles on the current floor).
- Deterministic-tile law: dice consumed LAST in `genFloor` (piles after
  plates/doors/keys) kept every shipped layout byte-identical — copy this pattern
  for any future placed tile.

## Open questions
- None waiting on Jon (no `waiting-jon` issues filed this session).

## Board state at wrap
- Issue #12866: CLOSED, labels `shipped,lane:games`; wrap comment posted (live
  URL + DEPTH line).
- #12881 polish pass: OPEN, `feedback,lane:qa` — next QA round's TEN-DEEP job.
- Ladder: no steer/priority items seen at tick; board empty at kick.
- Main checkout `~/Dev/retrogames`: detached at `origin/main`; this lane's
  worktree detached at `origin/main` after forge-merge cleanup; wrap on
  `state/c-wrap`.
- **Wrap PR #12882 is OPEN and HELD by the red-main freeze**: nightly
  run 52980932935 (created 14:22Z on `39f418c`, BEFORE this session's
  merge) failed `full-smoke`; warden filed RED MAIN #12880 at 16:55Z,
  studio owns it (#6192 — this lane did not touch it). forge-merge
  refuses docs-only merges while the freeze is up, as the law says.
  Next lane: once a nightly on main is green, `scripts/forge-merge.sh`
  from `state/c-wrap` lands the wrap; nothing else about it is owed.
