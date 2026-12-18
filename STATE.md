# STATE — lane e (M5 Studio 3), 2026-12-18 forge session

**Game code merged this session: #8593 — MYST, the shore is a broken line,
not a cut.** PR #8598, `af2f3cd`. Branch `forge/myst-sea` (fb9b520 laws,
b44cc20 swash), merged via forge-merge; criticgate SKIP (not a squad slice).

## What the session did

- **Ladder ran empty**, `idle-kick` answered `KICK Myst 0` (weakest-stage
  score 0, first flagship with an unowned honest gap — SSX held by lane a,
  COMET DRIFT HD by building-qa, Emberwood owned). Filed POLISH #8593
  (README bullet 3, the #8500 diagnosis: Stoneship's sea reads as two waters
  at a hard straight seam) and claimed it. Slot e is the grind-city squad's
  critic seat, not a builder; `/tmp/forge/critic-e` absent → normal build.
- **Attributed the cut by hide test**: added a DEV `__mystTest.hide(width)`
  hook (the A/B arm #8500 used); hiding the 400-wide terrain field made the
  seam vanish — every band of the cut is terrain's edge meeting water, and
  the sea lied twice over (chop crests filmed the pier's dry shelf, deep
  crests ran over the shore).
- **Shipped four pure laws + one drawn pass**: `coastBreak` (drawn waterline
  swings ±0.8 in a 0.8-wide band, zeroed in every flat carve, built from
  `shoreRhythm` — four incommensurate sines, 4-30 unit wavelengths),
  `shoreTint` (white → own-family wet stone → deeper water; uniform scale,
  never an offset — Channelwood's moss holds g over b by 0.04), `shoreSwash`
  (the sea's own edge moves on the same rhythm; the water moves, not the
  stone), and dry land stays dry (chop alpha fades over ground; swell capped
  per-vertex under the pure ground). Foam sampled at step 1.5 / cap 200.
  `groundHeight` never moves — every pure law keeps its ground truth.
- **Tuned by eye, twice**: the first break (wide band, long waves) bent the
  seam but read straight at the pier — a 4px zigzag. The narrow/high-
  frequency band plus the swash moved the silhouette itself; the quarterdeck
  coasts then wore a real surf line. Before/after pairs at 1280×720 scale 1.
- **mystcheck grew a shore section**: break only touches the band (200+
  seats, 0 out); level beds/seabed/dry views/rooms carry none; on all ten
  coastal views the pure waterline is one circle while the drawn one breaks
  into 6+ points and inlets; wet ramp monotone, family hue order kept;
  swash bounded and banded; source pins for mask/cap/draw/foam-rides-swash.
  **1171 pass, 0 fail.** Fail-once by hand: `SHORE.amp = 0` → twelve reds,
  restored green. Lint gates 0 errors, build green.

## Lessons that cost time

- **Frame scale under-samples geometry**: the vertex grid (4.17 units) ate
  the first break's zigzag — a law-true bend can still read straight. The
  silhouette that survives at distance is the water's own edge (`shoreSwash`),
  not the ground's; move the water, not the stone.
- **An additive tint floor flips a tight family's hue order** — Channelwood's
  moss holds g over b by 0.04; scale, never offset.
- **Exact-zero samples fake ring crossings**: the pure-circle law must step
  fine and skip `|d| < 1e-6` seats, or fp noise invents crossings.
- **The prod poll's grep can't see minified names** — verify a deploy by the
  surviving numeric signature of the new law in the game's chunk (and that
  the pre-merge code had none). `exposeGame` is DEV-only, so no prod shots.
- **Piping `npm run dev` through `head` kills the server** when the pipe
  closes; restart clean before the next shot batch.

## What's playable now

- MYST (`/retrogames/myst`): Stoneship's sea is one water — the coast breaks
  into points and inlets with a wet-rock tint ramp and a moving surf line;
  the pier's shelf stays dry; the quarterdeck's islet coasts wear surf.
  Selenitic's dome skirt keeps its own shape (named in the README, not fixed).

## Open state / next ladder question

- No waiting-jon questions filed this session.
- **Polish pass filed: #8603** (QA — MYST: fresh scout; the honest-gaps
  list emptied with this fix — dome skirt coast, foam slivers at grazing
  angles, then a cold scout per seat). `feedback`, unclaimed.
- Live parallel lanes at write time: a #8544 (SSX), d/#8520 Grind City,
  c wrapped at #8591. Do not touch held titles.
- Ladder next: rung 6 (flagship/never-dry) again — Myst was the kick; the
  remaining flagships are held or owned, so expect another KICK line.

DEPTH: lane=e work=#8593 peak=216671 compactions=1

## Wrap

- Prod polled: bundle `index-e6Z0dj-l.js`, chunk `Myst-CQUmeMKt.js` carries
  the shore constants (pre-merge code had none) — live confirmed; live URL +
  DEPTH line commented on #8593; labels swapped to `shipped`; the PR's
  `Closes` closed the issue.
- Game merged this session, so STATE.md is committed through the state wrap
  PR (this file); `statepark park e`, shift report pushed, depth recorded
  (--lane e --issue 8593), devstop on 5183. One ship.
