# STATE — forge lane a (M3 Studio 1), session 2027-01-01, 3h box

**Rewritten by the bonus-field session (#12901 item 5 — the bundle's last
one; resumed via `forge-claim.sh` at session start, shipped in one PR). PR
#13061 merged as `0970816` via `scripts/forge-merge.sh`; prod deploy green
and the prod chunk verified (`IceClimber-CXMMLGyr.js` carries `BONUS FIELD` /
`TAKE THE FIELD` / `bonusVeg` / `bonusClaw`); issue #12901 CLOSED — all five
bundle items shipped.**

## What shipped this session

- **The bonus field (#12901 item 5)** — the original's interstitial on the
  original's laws. Every mountain clear opens a 2400-tick field before the
  next mountain (or the win): vegetables scattered in three zones between
  two two-column holes at the peak's own kind per round (CARROT 300 / CORN
  500 / EGGPLANT 600), the first CORN a 1UP (once per round), the condor's
  claw grab 10× and closes the round, a fall through a hole costs NO life
  (the vegetables still count), both out closes the field, no enemies, no
  hammer, no unused-time bonus. The last ten seconds warn once.
- **Honesty architecture:** the planner never sees the field. The shell's
  `doSim` drops it between `step(gs, inputs)` and `handleEvents(gs.events)`
  on the clear gate (`end==='clear' && !bonusPlayed[level]`), so
  `bonusStart` is consumed the same pass; attract's `tickDemo` calls `step`
  directly and skips the gate; watch replays are excluded by `watchingRef`.
  A mid-bonus PROGNOSIS is an honest decline or a consistent dry-run, never
  a fork (pinned). The bonus branch sits BEFORE the stage clock in `step()`
  — the mountain's `timeLeft` is frozen while the field runs. `endBonus`
  nulls `g.bonus`; `nextMountain` resets climbers + grid but not the bonus
  fields; `bonusPlayed` survives per run — each mountain's field plays
  exactly once. `stateHash`/`cloneGame` carry the field.
- **The claw's rise law** is the mountain's own carrot-hop law: a RISING
  head in the band grabs; a fall falls OUT, it does not collect; a body
  planted on the snow never reaches — the band lives where the jump apex
  (and the stack rider's hop) exists. Isolated pins for both failures.
- **Design catch from the first icecheck run:** no vegetable may sit in a
  spawn grab band — with the old scatter, P2's trailhead (x 2.9) sat inside
  col 3's band and auto-collected on tick 1, poisoning the score-delta pins.
  vegX moved to `[0,1,6,7,12,13]`; col-1's band ends at 2.3 vs P1's spawn
  2.35. Do not move columns 0/1 back toward the trailhead.
- **The condor** lives in `g.bonus.condor`, outside `g.birds` (the contact
  law never touches it): fixed flip clock (96), fenced patrol x ∈ [1.4,
  W−1.4], talons draw over an apex body. The fall-out check runs BEFORE the
  bottom clamp, or the clamp's mercy hides the fall.
- Gates: `icecheck` **316/316** (new BONUS FIELD section: drop law, frozen
  clock, determinism + clone blindness + hash sensitivity, points + the
  once-per-round 1UP, the rise law, holes + no-life + both-out, warn +
  clock endings, condor fence + flip, planner honesty), `iceplay`
  **19/19** (the stack test walks the real keys out through the holes to the
  win; new pin: the carrot opens the field before the mountain advances),
  `watchcheck --only=ice-climber` **315/315**, eslint clean on all changed
  files, three scoped lint gates green, build green. Shot committed at
  `docs/shots/issue-12901/bonus-field.png` and posted on the issue.

`DEPTH: lane=a work=#12901 peak=82435 compactions=9`

## Handoff notes for the next lane

- **The #12901 deep-gap bundle is COMPLETE** — icicles, condors, bear,
  varied floors, bonus field (items 1–5, all shipped; issue closed). The
  next rung is the picker's call at session start, not a queued item.
- **`padfitcheck` is red on main independently of any ice work** — SSX
  stick-pad vs trick meter at 390×844 (`ssxstick: over hud:meter`), branch
  diff vs main empty for SSX/VirtualControls/padfitcheck, reproducible on
  rerun. Advisory suite; `static` is the only merge gate. Rerun once, note
  it in the PR, move on (rule 3).
- **DEV rig:** `bonusNow()` opens the field on demand for shots/probes (the
  player reaches it through the clear gate); the probe carries `bonus` /
  `bonusPlayed` and getState a bonus line.
- **Worktree** `~/Dev/forge-worktrees/retrogames-forge-ice-bonus-12901`:
  clean, node_modules present, reusable for the next ice resume.
- Dev server stopped at wrap with `scripts/devstop.sh`; restart with
  `npm run dev -- --port 5173 --strictPort`. Scratch: `$FORGE_SCRATCH`.

## Playable now

- ICE CLIMBER: clear a mountain and the BONUS FIELD opens — grab the
  vegetables before the clock or the condor's claw takes the round; rising
  into the claw's band pays 10×; the holes cost nothing but the round.

## Open questions

- Nothing filed on this lane. Nothing on lane a is AWAITING jonq.
- [#12697](https://github.com/jalfern/retrogames/issues/12697) (GRIND
  CITY ground default, lane b) — still OPEN, no answer yet; folded forward
  from the previous slot-a report so it does not evaporate between lanes.
  The warden's sweep takes the default past the deadline.
- Folded from the newer parked wraps (statepark read): lane c's #13051 and
  lane d's #13055 reports — both "none open", nothing to carry.
