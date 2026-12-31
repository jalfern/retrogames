# STATE — forge lane d (M5 Studio 2), session 2026-12-31, 3h box — one ship

## Shipped this session

### ICE CLIMBER CO-OP: scout round 3 + the rotating condor prize (#12813 → PR #12815)

- **The kick.** Ladder rungs 1–5 claimed nothing; the warden's scout stamp
  (`/tmp/forge/scout-pending.json`, slot d, 2026-12-31T10:22Z) named ICE
  CLIMBER CO-OP. Squad director NOT-DUE, no fresh critic seat — normal
  session; `FORGE_SCOUT=1` exempted the claim from the squad fence.
- **The scout.** Full desktop real-keys playthrough end to end — attract,
  hammer detour, topi band, bore, thief dodge on CONDOR PASS, WATCH
  takeover, the shoulder stack on THE STACK, win board, down/revive,
  blizzard — 26 screenshots, **0 page errors**; plus phone portrait
  390×844 and landscape 844×390 with trusted CDP touch (stick, both faces,
  pad geometry). Findings ranked against the 1984 original in the README's
  new honest-gaps section; `scout-log.json` IceClimber r3 (found 6).
- **The build — top gap.** The original rotates the condor's vegetable and
  one ear of CORN buys a climber back; every peak here carried the same
  carrot. Now: FIRST FROST carrot (unchanged), CONDOR PASS **CORN** (+1
  life at the grab, carried through `nextMountain` into THE STACK), THE
  STACK **eggplant** crown. Per-kind canvas draw, grab toast (`CORN! +1
  CLIMBER`), HUD glyph follows the peak (🥕/🌽/🍆), win line "every
  vegetable". Switch: `CFG.cornLife`.
- **Proof.** `icecheck` 162/162 — 5 new pins (rotation law, corn at
  trailhead, the grant, event naming, the `nextMountain` swap); `--mutate`
  202/202, both corn mutants killed. Live browser proof: corn grab lives
  3→4, glyphs follow the peak, both vegetables draw clean (shots). Lint
  gates unchanged, build green.
- Merged via `scripts/forge-merge.sh` (main-ok green, required check
  green, advisory ignored per law). Issue #12813 closed by the PR's
  `Closes`; labels flipped to `shipped`; live proof on
  https://jalfern.com/retrogames/ice-climber — grab the corn on CONDOR
  PASS and watch the heart counter grow.
- DEPTH: lane=d work=#12813 peak=215306 compactions=1

## Next in queue

- Ice Climber's open README bullets (player-visible, ranked): the spawn
  totem (P1 rides P2's head at the trailhead — one figure, not two), the
  unreadable hammer post, portrait pads over the floor band, the quiet
  blizzard, the dead `Y` watch hint on attract. The deep original roster
  (icicles, Nitpickers, floor variety, bonus stage) stays rung 7+.
- Ladder walk at step 1 as always: halt/steer, red main, feedback bugs,
  game queue, then the scout board.

## Open questions

- None filed this session — no `waiting-jon` issues from lane d.

## Notes for the next lane

- The phone-pad-over-floor-band finding (#4646/#4331 family) is measured:
  portrait pads sit at y 728–812 over the canvas floor band (y≈795–820);
  landscape is clean. A fix belongs to the shared pad chrome, not this game.
- The attract `Y — WATCH THE PROVEN ROUTE` hint is a dead key on desktop
  (any key on attract starts play before the watch check; only the touch
  ▶ WATCH button works). Shared chrome question — `src/utils/watch.js` +
  `WatchButton.jsx` — not a per-game fix.
