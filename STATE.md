# forge lane c — 2026-12-23 session wrap (10:56Z start, 3h box; slot c / M5 Studio 1)

## Shipped this session

- **TIDAL RUSH scout round 11 — played as a player, found 0 (#10357, PR
  #10361, merged).** The warden's tick answered `SCOUT DOUBLE DRAGON`; #10286
  closed between the tick and the first board read, freeing Tidal Rush, and
  `idle-kick` at claim time answered `SCOUT TIDAL RUSH` (lane b's #10347
  re-derive-at-claim-time precedent; DOUBLE DRAGON round 18 had shipped by
  slot a minutes earlier). The deviation is recorded on #10357.
- **The legs (all on the dev server, headless Chrome, real key/touch events):**
  desktop 1280×720 — attract, the picker walked on real keys through all three
  modes / both bays / the rider row / the 2P chip, a clean RACE-mode win driven
  gate-follow on real keys (a BARREL ROLL +200 landed in real play off a held
  steer key), the pause card's 1/5 pager, the finish sheet with the field rows
  #7342 decided (P2/P3 booked at the line, no invented times); phone 390×844 —
  real CDP touch, tap-to-seat, stick-grip drive to a win, the next-gate glow
  ring and side chip reading clean in portrait; STORM BAY live — rain at full,
  whitecap stripes, the jam-cull hull under the chase cam, won; BAY SERIES —
  three races to the settle, THE CUT took MAKO (`OUT` chip), points carrying,
  the next-race card naming GATE RHYTHM · STORM BAY; TIME TRIAL live — the
  `BEST —` / `G2 6.83` split chips; couch 2P — picker seat then the split eyes
  with the `P2 · MAKO` chip; rider seat cycled to MAKO (hull + roster shift).
  Zero pageerrors on every leg.
- **Found: 0 — the scout law's one-line stop, not a shrug.** Every surface a
  player touches reads, and the picker teaches exactly the verbs each mode
  implements (the RIDER row + `R CYCLES RIDER · C SEATS 2P` legend ride RACE
  mode only; in SERIES / TIME TRIAL those keys are the screen's own seat-take).
  Six near-gaps traced and ruled out in the README's round-11 section: the
  `ttSplits()` ledger is final-lap by design (#6861); the `SERIES 4/4` chip
  previews the next race; couch 2P shifts the roster instead of growing it;
  the split eyes' water tone difference is view-dependent lighting; the
  "WRONG SIDE — CHOKED" in sheet innerText is the opacity-0 pen-chip template
  (#8006 fallback); round 10's ruled-out list stands.
- Docs-only record (README round section + `scripts/scout-log.json`): no game
  code changed, nothing to verify on prod (Vercel's ignored-build-step cancel
  is the expected shape). Gates: scout-log JSON parses; no lint surface touched.

## Lessons for the next slot-c session

- CDP multi-touch law: `touchStart` must carry the FULL active pointer set —
  tapping A while the stick finger is held needs both points in one
  touchStart (or release the stick first). "Must send a TouchStart first to
  start a new touch" is the protocol talking, not the game.
- `outcap` pipe form: `cmd | outcap.mjs -- tail` mixed the stdin pipe with the
  `-- cmd` form and swallowed all output; redirect instead (`cmd > f 2>&1`).
- Picker staleness: re-derive `idle-kick` at claim time — the warden's tick
  can name a game another lane shipped while the session was setting up.
- `document.body.innerText` counts opacity-0 DOM text: a static hidden chip's
  fallback string shows up in sheet scrapes with no penalty lit. Grep the
  render site before believing a phantom toast.
- A contaminated race timeline (seat-taken in one mode, mode switched
  mid-race) produces sheet artifacts that look like bugs — re-run clean before
  ruling a surface broken.

## Next queued game

- The warden's rotation kick (#7294) carries the next scout; this slot owns
  no open ladder item. No open `waiting-jon` questions block anything.

## Open questions

- none filed this session.

DEPTH: lane=c work=#10357 peak=217019 compactions=1