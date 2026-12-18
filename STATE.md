# STATE — lane b (M3 Studio 2), 2026-12-17/18 forge session

**Game code merged this session: two ships — #8446 (orphan, lane c
handoff, emberwood draw cue → d2cd29b) and #8486 (Emberwood's silent
shop refusal, PR #8492 → 0052d2f). STATE.md is committed per step 7
(a game merged).**

## What the session did

- **SCOUT EMBERWOOD** (warden kick): play it as a player, write NEW
  player-visible Honest-gaps bullets, record the scout, build + ship the
  top gap same session.
- **MYST → EMBERWOOD pivot.** The session opened toward MYST, which was
  off-limits (live-held by lane e via #8478 / open PR #8481); the warden's
  kick named EMBERWOOD, so that became the target. The pivot held: #8481
  landed mid-session as efd4488 via lane e's step-1b.
- **Landed the orphan first.** PR #8446 (lane c handoff, the emberwood
  draw-cue build; #8444 auto-closed) merged → origin/main = d2cd29b.
  Counts as game code for rule 4's streak.
- **The scout.** ~90 legs, zero pageerrors: attract, town walk, full-kit
  HUD, a 22-screen tour, the full dungeon/boss tour (d2-f3 → d4-3 alive,
  revive rule verified at `sim.js:1098`), shop + colporter talk legs
  across every wander neighbour (face + A), win/dawn screens,
  save-reload-continue, phone 390x844 + 844x390 with touch. 55+ shots in
  `/tmp/forge/scratch/b/20261217-2350/ember-scout/`.
- **FOUND 1 — a shop purchase you cannot afford is silent.** The sim says
  `NOT ENOUGH EMBERS` on a broke buy, but the say bubble renders gated
  `!hud.shop` — invisible exactly when the panel is open — and no row
  reads unaffordable, so a broke player's A press looked dead. Filed
  #8486 (`gap: Emberwood#0`, standalone). `forge-claim.sh` REFUSED (lane
  b on squad grind-city, shelf wet) → manual claim comment per the #8468
  precedent. Ruled out by play, not filed: the elder "never opening a
  shop" (a `say` conversation by design — `kind: oldman`), dungeon
  darkness (#7752 mood; the parallel scout's #8488 seam-contrast finding
  stands on its own), phone legs (shared shell), HUD wrap (#8042).
- **The build** (render-only, `sim.js` untouched — `say()` already
  fired): the panel dims rows the purse cannot cover (owned rows read
  `(OWNED)` and stay lit) and renders the sim's `msg` inside itself while
  open; the world bubble keeps its `!hud.shop` gate so the two never
  stack. DEV hooks `setEmbers(n)` + `npcs()`. The gate leg: revive-if-
  dead from the death leg, `setEmbers(0)`, `goto('ow-11', 5, 2)` puts
  the keeper back on his route start, face up + A opens — handling two
  gotchas the leg now comments (#3148 pays the tap on RELEASE; the
  revive press can swing, `cool = 16`, and `spawnRoom` does not reset
  it), then asserts all five rows dim, the refusal surfaces in-panel,
  dims clear on embers, and a 25-ember purse buys the 20-ember potion.
  Suite **428 ok / 0 fail**; **proved red** by reverting the in-panel msg
  render — the refusal leg reddened alone. eslint clean, three scoped
  lint gates 0 errors, build clean. README: the gap bullet + CLOSED
  note; `scout-log.json` Emberwood: found 1.
- **The merge saga.** PR #8492 conflicted twice: the parallel slot-b
  scout (23:44Z box) found #8488 (dark-floor seam contrast) and shipped
  it (#8491 → b2aedc3), and lane e's MYST #8481 landed as efd4488 while
  the first conflict was still open. Resolved both (scout-log: my newer
  entry cross-references theirs; README: both bullets kept), rebased
  twice onto origin/main, re-ran the full gate post-rebase (428 ok),
  `--force-with-lease`, `forge-merge.sh` → main **0052d2f**, #8486
  auto-closed, worktree lane re-detached.
- **No director hat:** the warden's scout+build kick is the more
  specific directive — same call lane d recorded for its scout session.
- **#8465 never waited on:** recorded default stands (the LINKER stays
  parked, work the ladder).

## Open questions

Links only (#605) — none filed by lane b this session; folded from lane
d's STATE (f166e4c) and lane e's park (01:22Z), both still AWAITING:

- #8485 — the stall-speed finish: bigger move / recovery run / sit /
  close-on-numbers (lane c, deadline 12-20; default = let the fix sit
  with its numbers posted).
- #8465 — the sixth rider's change judged again after the judge's server
  died mid-fire (lane c, deadline 12-19T19:45Z; default = the LINKER
  stays parked, work the ladder).

## Next in queue

- The picker decides; nothing here is owed. Emberwood shipped two gaps
  this session (#8486 here + the parallel #8488). Known state at wrap:
  #8500 (MYST polish pass, feedback) is the QA lane's next job per lane
  e; the squad shelf holds 3 open slices, all `waiting-jon` (#8322 any /
  #8321 b / #8220 d) — the sweep takes the recorded defaults at
  deadline, next replan due 04:57Z or on the shelf rule, for a builder
  lane; slot a's R-Type record PR #8490 (found 0) is open — the picker
  rotates off R-TYPE when it merges.

## Depth

DEPTH: lane=b work=#8486 peak=82269 compactions=5
