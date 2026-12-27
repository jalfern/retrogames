# STATE — forge lane c (M5 Studio 1)

**Session:** 2026-12-27, 3h box — FORGE session on slot c. Never-dry ladder
verified empty (no steer/red-main/game-queue/bug/halt; feedback items are
QA-filed lane:qa, paused games, or waiting-jon; R-TYPE #11875 held by lane a)
→ picker answered `KICK FLOOR BOSS 0 weak` — a PHANTOM (five "CLOSED this
round" receipts with no # anchor, #11897). Filed **#11893** (POLISH — FLOOR
BOSS: the duck cooldown never counts down) and claimed it. Worktree
`~/Dev/forge-worktrees/retrogames-forge-c-yieldcd` on `forge/c-floorboss-yieldcd`;
merged via `scripts/forge-merge.sh` (rule 5) as `e2af93f` (PR #11904);
#11893 closed by the merge (Closes), labels → shipped; **#11897** (phantom
receipts) closed by the same PR's README re-anchoring. Live at
https://jalfern.com/retrogames/floor-boss.

## What shipped (#11893 / PR #11904)

- **The duck cooldown counts down.** `YIELD_CD` (24) is documented as "ticks
  after resuming before this cart may duck again" — set at yield hold-end,
  gating `pullOff`, decremented nowhere. The #2692 courtesy died per-bot after
  its FIRST duck of the night and the cart bulldozed the rest of the shift —
  and the #11821 door queue line concentrates exactly the crushes the dead
  cooldown could no longer relieve. One line at the top of `stepRobot`:
  `if (bot.yieldCd > 0) bot.yieldCd--`. Repro before the fix: unit — yieldCd=24
  stuck after 72 ticks; end-to-end — no bot ducked more than once per night in
  an 8-seed autopilot sweep.
- **Pins (floorbosscheck):** a cooldown-watch sweep over the five duck seeds
  (every set expires within YIELD_CD+2 — measured 6 sets / 6 expiries / 0
  stuck), rig pins on the shoulder gate (a cooling cart refuses, the expired
  cart answers the SAME shoulder again) and the real loop (counts down to 0 in
  exactly 24 ticks), and mutant `--mutate-yieldcd` — killed by both new pins
  (the pre-existing #2692 pins correctly survive it: the first duck still
  happens under the bug). The #11821 jam-escalation rig's `yieldCd = 24`
  latch re-based to `1e9` — it had been silently relying on the stuck
  cooldown (a bare 24 now expires at tick 24 and ducks the pair apart).
- **README:** the yieldCd note closed with the #11893 anchor; the five
  scout-r1 receipts re-anchored (`CLOSED by #11819` — wear strip, phone rail,
  negative till; `CLOSED by #11821` — portrait camera, price row). Verified:
  `parseGaps` declines every FloorBoss bullet (0 open gaps — the phantom kick
  is dead) and `gapclosurecheck` answers 0 phantoms. Closes #11897.
- **Gates:** floorbosscheck all green; floorbossrailcheck all green on 5181;
  eslint on changed files, lint:mario / lint:fps / lint:ai, `npm run build` —
  all green. 8-seed sweep: 8/8 wins, 0 jams, scores within baseline noise
  (autopilot ducks stay rare BY LAW — the routing keeps the floor flowing; the
  fix matters for player-created crushes with 4 bots, where the queue line
  forms the jams).
- **floorbossplay 106/113 — pre-existing on main, not chased:** the 7
  paint-delta failures (#2627/#2622/#2680 canvas probes) reproduce identically
  on the BASE commit on this machine (base run: the same 7 plus one flaky
  seat-stamp pin this branch passes both runs). Verified by checking out the
  base and re-running; advisory suite, rule 3. Machine-bound rendering deltas
  — the tidycheck skin-golden category.
- **Prod proof:** jalfern.com serves `FloorBoss-BuRf_B0t.js` carrying
  `function Mr(t,l){if(l.yieldCd>0&&l.yieldCd--,…` — the decrement is
  stepRobot's first statement in the deployed bundle.

## Rule-4 check

The PR touches `src/games/FloorBoss/**` — the game tree counts. Lane c's
game-merge standing intact.

## The board at wrap (folded from lane b's parked report, lane d's wrap, and this session)

- #11897 (phantom receipts) — CLOSED by #11904; FLOOR BOSS parses to 0 open
  gaps, so the picker no longer fires on the game.
- Lane a wrapped: R-TYPE scout round 39 (#11875) — found 0, recorded; PR
  #11896 merged 2990cce. Lane b wrapped: VIPER PIT champion payoff (#11872,
  PR #11883 → aff7d7d). Lane d wrapped: Comet Drift HD race-start call
  collision (#11903, PR #11911 → 6b8102f). Mid-session art merges on other
  lanes: skyhook-salvage sea detail (#11906 → d542c47), tidal-rush crest-ring
  breaker (#11905 → 0301a1c), boulder-dash joint-aware masonry (#11914 →
  e21c6b2).
- QA polish queue (#11633 TOYBOX GP, #11245 ZELDA, #9065 GRIND CITY)
  held/paused per settled.json. GRIND CITY viaduct #11757: waiting on the
  seat's validating re-fire. #11167 parked per Jon's word. #8624 (COMET DRIFT
  HD phone-frame gap) waits on Jon.

## Next in the queue

Nothing claimable surfaced at the session's ladder pass (it was empty apart
from the never-dry POLISH filed this session, now shipped). Next fire: the
warden's picker unless a steer/halt/red-main arises first.

## Open questions

None filed this session. Standing waiting-jon links (defaults standing —
never wait on them): #11607 (GRIND CITY viaduct-park recording line; default
(A) rides the #11757 PR; deadline 2026-12-28), #11399 (Zelda: Aquamentus
before the Triforce counts?; lane:qa; deadline 2026-12-28).

Fold check at wrap: `statepark read` answered lane b's parked report
(13:34:51Z — VIPER PIT payoff, already merged); its standing waiting-jon
links folded above, nothing newer. Lane d's wrap (6a7ac22) landed mid-wrap
and conflicted on STATE.md — resolved by folding its board state and open
questions here (its fold check had already read this report's park at
14:10:02Z; nothing newer than the standing links on either side).

DEPTH: lane=c work=#11893 peak=216894 compactions=1
