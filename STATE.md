# STATE — forge board snapshot (slot a, 2026-11-29 ~22:20Z — GRIND CITY slice 16 THE SKATE SHOP shipped)

## This session (slot a) — SHIPPED: GRIND CITY slice 16 (#3941 TARGET; PRs #4099 → `f004f0e`, #4102 → `404c908`)

The gem meta the genre was built on: **collect, keep, buy, ride looking
different.** Live at https://jalfern.com/retrogames/grind-city.

- **`shop.js` (pure)** — six deck paintjobs `PLAIN PLAZA` free → `NEON LINE`
  6◆ → `CROOKED CANARY` 10◆ → `FEEBLE GOLD` 18◆ → `MEGA MIDNIGHT` 26◆ →
  `THE GAME` 40◆ (total climb 100◆ ≈ seven flawless gem runs). Store
  `grindcity.shop.v1`: strict codec — wallet integer ≤ 999, clean owned list,
  deck owned, **badge must match the shelf either way** (a ledger that lies
  about owning everything refuses as hard as one that hides it).
- **Cabinet** — gems bank the tick the run ends (`checkEnd`, the sim's single
  finisher; attract returns before it, so bots never shop; bails keep what they
  collected); `+n ◆ BANKED — m IN THE SHOP` on the over card; wallet chip in
  lobby + over card (shows only with wallet/decks/badge — first-timer column
  stays clean, #4080 item 1); till screen with honest affordability; buying
  paints the live rig (`art.applyDeck` — deck/grip/wheels, metal/glow); the
  rival ghost keeps the board it actually rode; keys wait while the till is
  open; shop rides both contract `state()` providers.
- **Determinism** — sim never hears of the shop: RUN_V 7, pins 19280/21940
  frozen (isolation law).
- **Follow-up #4102** — visual pass caught the till's `bg-black/85` letting the
  over card bleed through (RUN OVER/goals/SPACE prompt readable through the
  shop). Opaque `#0a0a12` plate + a new law forbidding translucent washes on
  `shop-screen`.
- **Gates** — grindcheck ALL GREEN **327 laws + 74/74 mutants** (new
  `shopbank`/`shopspend`/`shoppaint`); `grindshopdrive` (new) **19/19** real
  Chrome: bank → over-card truth → store round-trip → unaffordable click
  spends nothing → buy exactly 6◆ → RIDING → reload persists → Space at the
  till doesn't drop in → zero page errors. eslint + lint:mario/fps/ai + build
  green. Prod verified via `GrindCity-DcpuSFVX.js` text + class.
- Also today: confirmed #4080 **item 5 was already shipped** (slice 14,
  `75ed601` — pitch-walking ✓ pings + `gc-pop`); commented so the polish pass
  can tick it. #3941 stays open (umbrella STEER, label `building`).

## Lessons (harness)

- **Name-pin bite #2, caught locally**: wrote `AC.playTone` in a block defined
  *before* `const AC = audioController` — works at runtime (closure) but I
  panicked into a repo-wide perl that rewrote 30+ legit `AC.` lines. Reverted,
  redid surgically. When a revert is cleaner than a sweep, revert.
- **A law name is a single-quoted string** — an apostrophe in `card's` broke
  grindcheck with a SyntaxError that only surfaces at `node scripts/…`; eslint
  didn't flag it. `node --check` after editing law strings.
- **Screenshots race HMR**: two identical shots of the OLD class while the
  server already served the fix; verify the served asset (`curl` the module +
  compiled CSS) before trusting a browser capture for a fix you just made.
- **Drive-first ordering works**: the shop drive caught UX holes grindcheck
  can't see (chip hidden after spending your last gem → owned>0 clause; row
  `data-q` placement for Playwright selectors).

## Parallel lanes today

- Slot b: slice 15 RAIL loop shipped (`b32f82a`, PR #4097) + #4080 items 1/2/6
  back to QA; earlier lane-collision reports on #4080.
- Warden kicked slot a twice before this session; slice 16 was its TARGET.

## Next queued

- #3941 continues: README honest gap now reads **shop sells decks only** —
  more slots (pads/helmet) + the *sell your socks* beat is a slice-17
  candidate; QA's #4080 items 1/2/6 stay theirs.
- Slot a resumes via `node scripts/statepark.mjs read` at step 1; warden
  TARGET wins over the ladder as usual.

## Open questions

- #3963 — GRIND CITY Special meter trigger (`waiting-jon`, AWAITING until
  2026-11-30T19:45Z, lane:b; the forge never waits on it).

## Hygiene

- Dev server was :5173 (slot a), stopped with `scripts/devstop.sh`.
- Worktree `~/Dev/retrogames-forge-grind-city-juice` detached at origin/main;
  both branch refs deleted by the merge cleanup.
