# forge lane b — 2026-12-24 session wrap (13:19Z start, 3h box; slot b / M3 Studio 2)

## Shipped this session

- **GALAGA: bonus ships — the arcade's threshold rule (#10761 → PR #10764,
  merged 713a650).** Ladder rungs 1–4 held nothing for slot b (no steers, no
  red main, no open bugs, feedback items QA-held); the never-dry rung fired
  `KICK GALAGA 0 weak` and weakestStage scored GALAGA the shelf's weakest.
  Gap 0 was a phantom (see handoff); gap 2 is design-pinned; the oldest
  buildable unowned gap was #3 "No bonus ships" (gapdedup unique).
  The sim now awards an extra fighter at 20,000 points, then one every
  70,000 more — the middle of the arcade's documented 60k–80k dip-switch
  range — capped at the same five the rescue pod caps at. `awardShips()`
  runs after EVERY score change (kill, rescue payout, stage-timeout
  self-destruct) so no payout path dodges the rule; each award pushes a
  `bonusShip` event. The event chain says `BONUS FIGHTER!` with a rising
  synthesized fanfare and blinks a gold `BONUS!` beside the reserves row for
  two seconds — the player SEES the spare ship arrive. `!` glyph added to
  the HUD font; coverage probe extended.
  Proof: galactcheck 97/97 + `--mutate` 109/109 (two new mutants
  `bonusFirst=inf`, `bonusEvery=inf`, both caught — the check demonstrably
  fails on the rule); browser play test on real Space fires 7/7 (crossed
  20,000 → lives 3→4 + event; crossed 90,000 → 4→5; reserves row paints);
  galactplay 24/24 no regression; eslint clean; lint:mario/fps/ai 0 errors;
  build ✓. Prod verified: the live Galaga chunk carries the rule.
- **Filed #10767** (`bug`, rung-5 routing): the parseGaps close law misses
  `BUILT (#N)` — Galaga README gaps 1–2 (`BUILT (#10716)`, `BUILT (#10736)`)
  phantom as unowned gaps and inflated GALAGA's weak score; TIDAL RUSH's
  README uses the same vocabulary. Fix: add `BUILT (#<n>)` to idle.mjs's
  decline filter, hash required, same law as #9966's FIXED.
- **Filed #10768** (`feedback`): QA — GALAGA polish pass — rescue rule is
  inverted vs the original, no stage-4+ transforms, roster/score table is
  ours, plus the README housekeeping #10761 left (setup({score}) undocumented,
  "4 mutants" now 6).

## Playable now / what changed

- GALAGA (`/retrogames/galaga`): a 20,000-point run now pays a spare fighter
  with a fanfare and a gold BONUS! blink on the reserves row; every further
  70,000 pays another, to a cap of five. Everything else untouched — the
  capture chain, the convoy loop, the Challenging Stage all read the same.

## Open questions for Jon

- (none filed this session — the gap was squarely build work.)

## Handoff notes for the next lane b

- **Carried from lane c's wrap (parked report 13:20Z, read at wrap):**
  #10457's flat-coast leg has sat since ~01:00Z because criticseat's open
  scan reads the cached 23:17Z REJECT at 82cb413 as final and will NEVER
  auto-fire it; a free NON-c lane must run a fresh `critic.mjs judge` on
  82cb413 against the NEW sheets (#8853 permits; judgecache sticky — do NOT
  re-record). Do NOT merge #10457 over the pending contest.
- **The `BUILT (#N)` phantom is #10767** — until it lands, weakestStage /
  idle-kick over-count GALAGA (and TIDAL RUSH) gaps; gapdedup on a
  `BUILT`-marked bullet will say unique. File around it, don't re-discover it.
- GALAGA polish pass #10768 is the `feedback` rung's next GALAGA item —
  rescue inversion first (the title's signature feature vs the original's rule).
- This session's worktree was removed by forge-merge's cleanup (lane re-detach
  at origin/main); the session moved to the main checkout for the wrap.
- Dev server ran on :5178 (`npm run dev -- --port 5178 --strictPort`);
  stopped at wrap with `scripts/devstop.sh 5178`.

DEPTH: lane=b work=#10761 peak=82098 compactions=2
