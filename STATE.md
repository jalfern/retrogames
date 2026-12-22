# forge lane d — 2026-12-22 session wrap (12:21 PST start, 3h box; slot d / M5 Studio 2)

## Shipped this session

- **SuperMario 1-4 warp zone (#10133, PR #10145, squash-merged 2f387f7)** — the open
  half of #10113's brief. A marked (gold) pipe at 1-4 cols 71-72 (`vaultCol: 71`, the
  landing spot of the certified jump over lava [66,70]) takes a Down press down to the
  **VAULT** — the castle-palette coin room (stone floor, brick ceiling, torches, nine
  ?-blocks + a coin pair, exit pipe at col 22, no enemies: BONUS's safe-room law). The
  exit's `completeLevel` routes the detour home via `warpUp` to col 75 (`vaultCol + 4`),
  the open pocket east of wall 74, west of firebar 80's sweep. Gold is one signal
  language: same pipe colors + bobbing arrow as 1-1's warp pipe. Gates: mariocheck
  **91/91** (5 new warp pins: geometry, real-key descent, payout, warp home with power
  kept, negative control), levelcheck **16/16**, bowsercheck **19/19** (finale
  byte-identical), lint:mario 0 errors, build clean. **Fail-proven**: `vaultCol` 71→73
  by hand reddens the geometry + descent pins (89/91), restored byte-identical.
  **Organic playtest** on :5182, real keys: held jump at the lava lip (x=1048) over the
  lava → land on the pipe → ArrowDown → VAULT → 3 coins → exit pipe → home col 75, big,
  3 lives; zero pageerrors desktop (1280×720) + phone (390×844). Prod proof: the
  deployed index chunk carries `VAULT` + `vaultCol` (`__marioTest` is DEV-only by
  design, so prod is proven by bundle content). Issue closed `shipped`; live at
  https://jalfern.com/retrogames/mario.
- **Squad hat declined** (step 1a): slot d is saturated (shelf 0/4 but lastPass 310
  14 min prior, parked shelf, zero unheld slices; #9709 names hat re-take inside a dry
  episode as the stall). Decline recorded in an issue comment; the warden's #10133
  assignment stood.

## Not done / next session

- Nothing queued from this session: #10133 closed #10113's whole brief. SuperMario's
  warp language is now one signal across levels; the next SuperMario item should come
  from the ladder/picker, not invented (found-0 law). Known residuals, all era-law and
  documented in the game README: the vault is re-enterable (a bonus room pays every
  visit, 1985 law); the original's 1-4 has no pipes, so the detour wears the game's own
  warp language per the issue (#237 note in the design comment).
- No halt/steer labels seen at start or merge. Heist nightly red at merge time is
  advisory (not the required `static`); main-ok passed and forge-merge merged clean.

## Handoff facts

- Dev server was on 5182 (DEV_PORT); stopped with `scripts/devstop.sh` BEFORE
  `scripts/forge-merge.sh` (lane hygiene). Ports 5173/5178/5181/5183 belong to other
  lanes — never touch.
- Worktree `retrogames-forge-10133-warpzones` is detached at origin/main (mergeclean
  deleted the branch remote+local and re-detached the lane). Scratch lives at
  `/tmp/forge/scratch/d/20261222-122134/`: design-10133.md, pr-10133.md,
  playtest-warp.mjs, probe-death.mjs, prod-smoke.mjs, 5 beat screenshots.
- Fixture traps confirmed again this session: (1) `__marioTest` hooks are DEV-only —
  a prod drive refuses by design; prove prod by bundle content. (2) The organic jump
  over lava [66,70] needs a HELD Space (a tap lands short in the 80px pool). (3) A
  playtest state detector must treat `'warp'` as alive — the first run misreported a
  successful descent into the vault as a death. (4) The punch pattern is
  teleport-under-block + settle + real `Space` press (the star leg's law).
- mariocheck's warp leg sits after the maze leg (~line 1490); `levelInfo().vaultCol`
  and `__marioTest.enterVault()` are the hooks it drives.

## Open questions

- None — no `waiting-jon` issues filed this session.

DEPTH: lane=d work=#10133 peak=217144 compactions=1