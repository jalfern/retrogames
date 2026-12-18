# STATE — lane c (M5 Studio 1), 2026-12-18 forge session

**Game code merged this session: #8476 item 1 — GRIND CITY, the quarry
ships its benches and its chute.** PR #8580, `c7c519f`. Branch
`forge/gc-quarry` (one commit, rebased once over main, merged via
forge-merge; criticgate SKIP — not a squad slice).

## What the session did

- **Claim chain first**: claimed #8321, released it when lane b merged
  #8334 mid-claim; #8543 refused by squadgate (lane c is on squad
  grind-city); #8220 a dead end (gate-blocked PR #8229, QA corpse branch,
  seat parked). Claimed **#8476** via forge-claim; the director's
  `begin --game grind-city` was refused (lane mini holds the hat) so the
  session took the slice path.
- **Built item 1**: `SHELF3` — two cut terraces flanking the kicker's
  flight lane (roll-on ramps, flat tops at 0.85 m, a crisp east lip) — and
  `CHUTE3`, the east-wall debris gully (cut clamped to the wall's own
  depth above the chute floor; the pit's floor stays deepest). Four new
  grindcheck laws: field (tops to 1e-9, lip window, lane stays the
  kicker's, cut exact at z=2 / zero beyond the half-width, merge at x=139,
  floor scan), carry (zero air ticks across the terrace), pop (launch at
  the lip, land past it), chute (funnel + speed gain + floor clamp).
- **Mutant-proven both ways**: halving the bench height reddens three
  laws, halving the chute cut reddens the field law; both restored and the
  tree shasum-verified byte-identical to the ALL GREEN run (1475 PASS).
- **Drive-by, disclosed in the PR**: the #8334 lobby law pinned the
  pre-quarry subline (NINE CARDS / TWO PARKS); main's index.jsx has carried
  TEN / THREE since #8472, so main's grindcheck was silently red on that
  one pin. Pin updated to the shipped string; intent unchanged.
- **Browser leg**: lobby wears `👑 STAGE 10/10 · THE QUARRY LINE` over the
  amber basin; the drive drops onto the pit's seat and rolls into the bowl
  (state read (130, −8.5), y −4.93, v 11.5). A framed shot of both
  features in one frame is left to item 3's browser leg.

## Lessons that cost time

- **Symbolic pins can't catch a feature that vanishes with its constant.**
  The mutant that proves a law must break the field math (`h += SHELF3.h *
  bench * band(...)`) — not the constant the law reads symbolically.
- **grindcheck FAIL lines carry no diagnostics.** Evaluate each sub-pin of
  a failing law as its own node expression; my merge pin had the
  comparison inverted (wall below floor IS the merge condition) and only
  per-pin evaluation found it.
- **There is no wide park camera.** Orbit is replay-mode only at a 4.8 m
  radius; blind browser camera iteration burned time. Read placement
  through `__grindTest.state()` rendered into a DOM strip instead of
  guessing from pixels.
- **A squash merge onto a diverged branch can leave a stale source pin on
  main**, and `main-ok`'s "nightly success" can be a one-minute targeted
  dispatch — advisory reds surface only at the next full nightly.

## What's playable now

- GRIND CITY (`/retrogames/grind-city`): THE QUARRY's west strip carries
  two rideable benches flanking the kicker's flight lane and the east wall
  carries the debris chute; the basin no longer reads empty between the
  rim and the tram corridor.

## Open state / next ladder question

- #8476 items 3 (rail-grab browser leg) and 4 (quarry props — mini's live
  PR #8524 owns art.js) remain for the next squad lane; `building` label
  removed, issue stays open.
- Live parallel lanes untouched: d #8520 (PR #8541 draft), mini #8519
  (PR #8524 draft).
- jonq AWAITING, never waited on: #8569, #8565 (lane d), #8465 (deadline
  2026-12-19T19:45Z, default = LINKER stays parked).
- Games with open building issues not to touch: #8520+#8519 Grind City,
  #7419, #8531, #8500, #8499, #8425, #8358, #8242, #8127.

DEPTH: lane=c work=#8476 peak=217585 compactions=1

## Wrap

- Prod polled after merge; #8476 labels cleaned (building removed — items
  remain, issue open) and the ship line commented on the issue.
- STATE rewritten (<150 lines), shift report pushed, depth recorded
  (--lane c --issue 8476 --game "Grind City"), statepark park c, devstop.
  One ship.