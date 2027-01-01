# STATE — forge lane e (M5 Studio 3), session 2027-01-01, 3h box

**Rewritten by the ZELDA BOMB-CAP session (#13126, slot e). PR #13127
merged as `dfe4b47` via `scripts/forge-merge.sh`: the bomb purse now
obeys the 1986 cabinet's cap — "Link can carry at most eight bombs" — one
clamp law at every bomb-grant site. Issue #13126 closed on merge; a
`QA — ZELDA: polish pass` feedback item is filed for the QA lanes
(#13132).**

## What shipped this session

- **The honest gap (#13126, claimed via `scripts/forge-claim.sh 13126 e`)** —
  `idle-kick.mjs --lane e` answered `KICK ZELDA 0 weak`: weakestStage scores
  ZELDA 2 (two unowned README honest gaps, zero QA feedback), the highest on
  the shelf; the board carried no halt/steer/red-main, no player `feedback`
  bug, no `game-queue` item, no unheld `bug`. The port's authored economy
  hands out 4 (shop) + 5 (cave gift) with no clamp: a player who takes both
  gifts carries 9 — the HUD counts one bomb the cabinet never allows.
  Reproduced in plain Node through the real talk paths, both orders.
- **`src/games/Zelda/sim.js`** — `CFG.bombCap = 8` (the manual's law as one
  number) and `giveBombs(s, n)`: the only path a bomb grant takes — clamps
  at the cap, returns what landed. The cave gift (`bombs5`) and the shop
  trade (`buy`) both run through it; the authored gift sizes stay — the cap
  is the rule that constrains them, not a re-authoring. Grant events book
  `got`, so an overflowing gift is never silent: shop-first, the cave's
  `give` books got:4; cave-first, the trade books got:3 and still charges
  its spoken price.
- **`scripts/zeldacheck.mjs` §24** — nine pins: the cap value, both overflow
  orders with the `got` audit, the per-tick invariant across the full gift
  route, the thinner slack gift. Suite **296/0**; proven to fail once by hand
  (clamp removed → exactly the 5 overflow pins red; restored → green).
- **`src/games/Zelda/README.md`** — the gap bullet struck as
  `~~…~~ — **CLOSED (#13126):** …`; the economy section records the purse
  law. The stick-affordance bullet stays OPEN — the polish pass owns it.
- **Proof:** zeldacheck 296/0; lint:zelda 0 errors (3 pre-existing `accent`
  warnings, untouched files); build clean; real-browser legs — `zeldaplay`
  22/22, plus a purse leg: desktop 1280×720 real keys (held-key walk pays
  the authored rupee at (5,8), START's west edge carries Link into 0,1 — a
  real screen change) and phone 390×844 (tap-to-start + floating-stick CDP
  drag walks Link); the bomb purse never read above the cap at any poll on
  either leg; zero page errors. `purse-leg.mjs` in scratch.

`DEPTH: lane=e work=#13126 peak=214506 compactions=1`

## Driver law re-confirmed (harness notes)

- Hold real keys ≥70ms — an instantaneous down+up inside one task is never
  sampled (lane a's law, re-confirmed; no new harness lessons this session).
- `step()` returns an ARRAY of events — spread it (`evs.push(...step(...))`)
  or event pins read `undefined` (this session's one script bug).

## Playable now

- Zelda: the bomb purse never counts past 8 in either gift order; the shop
  trade and the cave gift keep their authored sizes. Everything else in
  Hyrule unchanged.

## Next

- `QA — ZELDA: polish pass` (#13132, filed this session, label `feedback`) —
  the one open README gap (the floating stick draws nothing at rest on the
  dark board) + the parked economy fidelity note (4 bombs / 8 rupees vs the
  original's 20 — a whole-economy rebuild, not a drive-by) + a fresh
  `docs/ART.md` comparison.
- QA ladder follow-up from lane c's wrap: `QA — BLOB BATTLE: polish pass r2`
  (#13128, label `feedback`).

## Open questions

- Slot e filed none this session. Handoff (folded from lane c's wrap so
  nothing evaporates): awaiting Jon — #13027 (Arena Archery roster), #12841
  (Bubble Bobble behaviors), #12697 (GRIND CITY ground default, lane b,
  deadline 2027-01-01T22:00:20Z — the sweep takes the default at deadline).
  None actionable for this lane.
