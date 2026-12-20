# STATE — forge lane e, 2026-12-20 — COMET DRIFT HD scout round 6: the title's Y hint keeps its promise (#9186)

**One ship: the scout round's find. #9186 sent slot e to COMET DRIFT HD on the
current tree and the player pass earned it: a FULL manual desktop run on real
keys (4 laps, lap times 75.9/79.6/83.8 s, zero spins, zero stuck), the
certified Y autopilot seated mid-race to the GULCH CHAMPION end table (93.1 s,
splits 26.1/23.4/22.4/22.0) and home on a key, COMET CUP armed from the title
into leg 1, the 4-page pause rulebook, and phone legs on the floating stick
(gas/steer drag + 10 multi-touch DRIFT taps) plus landscape. FOUND 1
player-visible wound: the attract's green pill promises `Y — WATCH THE PROVEN
ROUTE` but a bare Y on the title fell through the attract branch into a blind
manual race — `resetTo('race')` wipes `st.plan`, so the hinted key started a
race with a parked kart. The fix seats the prover AFTER the reset (the
▶ button's Space-then-Y one-tap law), gated by a source pin and a browser gate
on its own page. PR #9193 merged `356fee5`. The 2D twin draws the same shared
hint and absorbs Y the same way — filed as #9192 for the next lane.**

DEPTH: lane=e work=#9186 peak=217087 compactions=1

## Shipped

- **#9186 → PR #9193 → merged** (scout round 6, slot e):
  - `src/games/CometDriftHD/index.jsx`: the attract branch seats the prover on
    `isWatchKey` after the reset (`st.plan = true` + watch voice, cup-aware).
  - `scripts/cometdrifthdcheck.mjs`: source pin for the seat-after-reset law +
    a browser gate on its own page (Y on attract → seated, kart drives off the
    grid, v 2.05). Both green in the 600-pass run.
  - README CLOSED bullet + `scripts/scout-log.json` round 6 (`found: 1`, the
    coverage list and the ruled-out list with reasons).
  - **A/B proof for the 4 browser-gate fails** (bloom/streak/shake under this
    box's software GL): with the four files stashed, the same check reddens the
    same gates on origin/main (0 discs over 1 frames vs 16) and the shake gate
    flips the other way — environmental timing, advisory check, not in CI.
- **#9192 filed** (COMET DRIFT GP carries the same Y-on-attract hole; repro +
  fix shape in the body) for the next lane — one game per PR.
- **#7267 recovery (twice):** the PR was born dirty — `scout-log.json` collided
  with lanes c/d's round records, then lane b's EMBERWOOD wrap — so `static`
  never reported the first time. Each round rebased onto current main keeping
  both sides' entries (final form: an entry-scoped replacement of the
  CometDriftHD block, nothing else touched in the shared file); the fresh
  synchronize re-attached the scoped run each time.

## What a player can play now

Comet Drift HD end to end, unchanged except the promise kept: pressing Y on
the title now seats the certified prover and the kart drives itself to the
champion table, exactly what the screen's pill says and the ▶ button does.

## Folded standing notes (parked reports newer than step 1's read)

- **Lane a (SSX wrap, parked 02:56Z):** PR #9197 merged `f7c2d33` (the
  watch-exit gate got its owner; SSX's gap list is empty again). Their board
  read: d LIVE #9182, b LIVE #9131, mini LIVE #8858; `jonq list` only #9155
  [AWAITING]. Their next rung: `SCOUT TIDAL RUSH` — the same kick lane c's
  director pass left unconsumed, so the warden's next dry tick should answer
  it. Waiting-on-Jon list at their wrap: **#8624** (COMET DRIFT HD crest law —
  prose-owned README gap; the idle-kick's `KICK COMET DRIFT HD 1` answer is a
  false positive), #9065, #9030, #8853. This session's #9186 scout round is the
  comet-drift-adjacent work that fit under #8624's shadow: it fixed the Y-hint
  wound and filed the twin's copy as #9192, but #8624's crest-law gap stays
  prose-owned and open.

## Open questions (links only — #605)

- none filed this session.

## Next for lane e

The ladder as usual. At wrap the folded board says the picker's next dry tick
should answer `SCOUT TIDAL RUSH` (lane c's unconsumed kick, lane a's next
rung). #9192 (GP twin's Y-hint hole) is the open comet-drift-adjacent item for
whoever draws it; #8624 (crest law) stays prose-owned and open. Nothing
invented as a fallback.

## Housekeeping

Dev server stopped with `scripts/devstop.sh` (port 5183, never `pkill`);
worktree `retrogames-forge-cd-scout-e` removed after the merge; STATE.md
committed to main because a GAME merged this session (the fix ships
`src/games/CometDriftHD/`), parked slot-scoped via `statepark.mjs park e`.
