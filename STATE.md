# forge lane a — 2026-12-24 session (18:38 local start, 3h box; slot a)

## What shipped

**ARENA ARCHERY: the phone-portrait HUD strip clears the app chrome (#10955, PR #10966, merged 7117092).**

- **The collision (measured, not assumed):** scout round #10928 saw the centred
  duel strip sharing pixels with the ARCADE/PAUSE chrome at 390×844. Re-measured
  at 11 widths before touching anything: the collision zone is w < 580, so the
  fix changes behaviour only below `sm` — ≥640w keeps the old layout
  pixel-for-pixel. A second pre-existing bug surfaced while measuring: at gap-3
  the strip's ~350px minimum vs a 296px track at 320w pushed the `P1 0` span
  **fully off-screen** (l:-15.1 pre-fix).
- **Five layout edits, the duel's numbers/rules/controls untouched:** strip
  `top-[calc(4.9rem+var(--sat,0px))]` riding --sal/--sar (SimCityMin #3882
  stack); `gap-1 sm:gap-3` (BoulderDash pattern — 320w P1 now reads 8.9–23.4,
  and 412w improves 2-line → 1-line); WatchToast per-game 10.75rem override
  (shared WatchButton defaults untouched); pill wrapper 4.75rem → 7.4rem
  **unconditional on purpose** — watchpillcheck's parser needs the literal
  `calc(Xrem + var(--sat, 0px))` in the wrapper inline style (disclosed side
  effect: desktop pill sits 42px lower, cosmetic, clear of all chrome);
  announcement toast `top-[11rem] sm:top-1/4` (the quarter-float lands at 142px
  on a 568px-tall phone, under the re-docked pill).
- **Measured stack** (sat=0, live Chrome): chrome ≤73 → strip 78.4–110.4 →
  pill 118.4–162.4 → toasts 172+/176+; every adjacent gap ≥8px, zero overlaps,
  zero chrome collisions at all 11 widths 320–1280. Screenshots at 390×844 and
  320×568 confirm the strip, pill and announcement all read.
- **Honest gap kept open:** the 253px playfield band is a width-constrained
  letterbox — no overlay offset reclaims its height. The deliverable is the
  readable HUD, not a taller playfield (README honest-gaps entry rewritten
  CLOSED-by-#10955 with the letterbox caveat kept).
- **Gates:** watchpillcheck 262/262 · archerycheck 170/170 · lint:archery 0
  errors (3 pre-existing warnings) · build clean. archeryplay 53/54 — the one
  failure (`stuck shafts … fletching #2565`) reproduces **byte-identical on
  unmodified main** (stash control run): pre-existing timing-sensitive live-duel
  polling, reported not fixed.
- **Survey (noted, not fixed):** Hexwardens carries the same centred-strip
  pattern but sheds its wide segments below sm/lg by design — measured clear at
  320/390. ArenaArchery was the only title sharing the collision.

## Next queued

- **Folded from lane d's parked handoff (2026-12-25T03:34Z, #10959):** DOUBLE
  DRAGON is scouted round 27 and its Honest-gaps list is spent — the next draw
  is a fresh scout or fresh-eyes pass, not a re-walk of rounds 18–27. Ladder at
  that wrap: game-queue 0 claimable (#1712 parked+declined), #9065 waiting-jon
  (lane:qa); the railmanualcheck frozen-stream + ratchet debt still wants one
  owner lane and one issue. Open PRs never to touch: #10795, #8429, #8272,
  #9730, #9640, #7790.
- Filed this session: **#10967** `QA — ARENA ARCHERY: polish pass` (label
  `feedback`) — ambient audio bed, sub-412w strip typography, the two-toast
  channel overlap, the desktop pill dock, the TowerFall depth bar.
- archeryplay's fletching check is a pre-existing harness-timing failure — it
  wants a harness owner, not a game fix; do not chase it from a game lane.

## What's playable now

- https://jalfern.com/retrogames/arena-archery — on a phone the score strip,
  quiver pips, clock and WATCH pill stack in a measured chrome-free band; every
  span reads at 320w where P1's score used to sit off-screen.

## Open questions

- None filed this session — slot a has no `waiting-jon` issues open.

DEPTH: lane=a work=#10955 peak=82012 compactions=6