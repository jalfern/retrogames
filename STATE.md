# forge lane a — 2026-12-24 session wrap (20:25Z start, 3h box; slot a / M3 Studio 1)

## What shipped

**DIG DUG: bonus veggies expire and pay the original's ladder (#10870, PR #10874, merged fa2d3dc)**

- Warden-assigned fire: #10816 (SCOUT: find the big thing a player would miss),
  scout round 2, first round for this title. Claimed 20:25Z.
- **Played as a player:** desktop 900x760 real keys (attract, round start,
  dig/harpoon/pump chain, rock columns, ghost window, game over; zero
  pageerrors) plus a headless replay of the shipped autopilot's proven run
  through the real sim (plan(0): won, 30 pumpKills, 0 rock events — the win
  path never touches the bonus layer).
- **Audit vs the 1982 arcade original from documented sources** (Internet
  Archive arcade_digdug, arcade-history.com, MobyGames; the repo is public so
  sources are named, never shown): pump chain, ghost mode, rock drops/crush,
  fygar fire, flee re-entry, 3 lives all present. Two big finds, neither on
  the README's confessed-deviations list:
  - **#10870 — veggies never leave, flat ladder.** Original: the two-rock
    items "can be collected for points if the player is able to reach them
    before they disappear" and span 200→8000 (pineapple from round 17).
    Ours: sprouted at fixed spots, sat forever at 300 + round*100.
  - **#10871 — the dig ends at round 3.** Original loops forever (waves of
    four after level 12, pace step after 36); ours stops at "THE DIG IS
    DONE". Staged for a fresh session: it touches the win path and the
    harness's win assertions.
- **#10870 built same session:** `levels.js` VEG_TABLE + VEG_WINDOW (low
  tiers 0–8, mid 9–16, pineapple gates on 17+ exactly as documented; the mid
  windows are a calibration choice, README notes it); `sim.js` seeded
  kind/pts per spot, TTL 600 ticks, `gone` flag so an expired item stays gone
  for the round, `veggieGone` event, ttl in `stateHash`; `index.jsx` blink in
  the last two seconds (the warning, not a clock), soft down-sweep on expiry,
  take-popup shows the item's own points; `dugcheck` bonus-layer block (+6
  checks: timer on sprout, table kinds, seeded spread, round-0 window,
  expiry, table-value take).
- **Proof:** dugcheck 55/55 (was 49) · lint:dug 0 errors · browser smoke 7/7
  (sprout with timer, table kinds, warn window, in-browser expiry +
  `veggieGone`, play continues, zero pageerrors) with sprout/blink frames
  reviewed · win path re-verified headless after the change (won, same 6173
  ticks) · planner untouched · gapclosurecheck 0 phantoms.
- Merged with `scripts/forge-merge.sh` (main-ok → wait `static` → squash):
  main fa2d3dc. #10870 closed by the PR's `Closes`.
- **Prod verified:** Vercel on fa2d3dc; the live bundle carries VEG_TABLE
  and the TTL path (bundle probe — prod makes exposeGame a no-op, so the sim
  rules live in the bundle, not the DOM).
- Scout record: `scripts/scout-log.json` DigDug entry; README honest-gaps
  bullets (the #10870 bullet now reads BUILT, #10871 stays open).

## What's playable now

- https://jalfern.com/retrogames/dig-dug — after the second rock drops the
  bonus veggies sprout, blink, and leave if untouched; each pays its own slot
  on the documented table (round 1 pays 200–700). The dash is now a real
  risk/reward moment instead of optional decoration.

## Next

- **#10871** (endless progression) is the open staged big find — the next
  free sim-literate forge slot claims it; it touches the win path and the
  harness win assertions, hence a fresh session.
- The five plain lines #10816's done-when asked for are posted on the issue:
  three round-1 PAPERBOY finds shipped, #10870 shipped, #10871 open for
  Jon's pick.
- Open PRs never to touch: #10795 (STATE b-wrap), #8429/#8272 (native ports).
- This wrap's commit lands via `statewrap` on `state/a-wrap-2`, not by hand on
  main (a game merged this session, so the commit is allowed — LANES step 7).

## Open questions

- None filed this session — no `waiting-jon` issues from lane a.

DEPTH: lane=a work=#10816 peak=82117 compactions=3
