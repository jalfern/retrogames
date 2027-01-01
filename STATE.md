# STATE — forge lane a (M3 Studio 1), session 2027-01-01, 3h box

**Rewritten by the ZELDA STALFOS-DROP session (#13113, slot a). PR #13117
merged as `46a3a8e` via `scripts/forge-merge.sh`: a slain Stalfos now pays a
5-rupee drop — the cabinet ten-slot table's modal row (59% of kills). Zelda's
honest-gap ledger is at zero open bullets. Issue #13113 closed on merge.**

## What shipped this session

- **The honest gap (#13113, claimed via `scripts/forge-claim.sh 13113 a`)** —
  `idle-kick.mjs --lane a` answered `KICK ZELDA 0 weak`; the ladder item
  took precedence over the DOUBLE DRAGON scout (board filled before start).
  Kill a Stalfos and the purse never moved — the one enemy row the cabinet's
  ten-slot drop table left unpaid.
- **`src/games/Zelda/sim.js`** — `killEnemy` gains the Stalfos row:
  `{ kind: 'rupee', worth: 5, x: e.x, y: e.y, t: 0 }` at the death tile,
  matching the port's one-fixed-drop-per-enemy law and the #11282 comment's
  own "chart's C group" claim. The Moblin comment's false "stalfos pay
  nothing" line is rewritten.
- **`scripts/zeldacheck.mjs` §23** — four pins: D1 carries its Stalfos; the
  death tile holds a 5-rupee; the kill ledger books it and fires the event;
  walking over the drop pays +5 (delta-based, since D1's authored loot lives
  in D1W). §23 defines its own `goto` (block-scoped to §12's copy).
- **`src/games/Zelda/README.md`** — the gap bullet struck as
  `~~…~~ — **CLOSED (#13113):** …`; drop-table prose corrected.
- **Proof:** zeldacheck **287/0** (+4 pins); lint:zelda 0 errors (3
  pre-existing `accent` warnings, untouched files); build clean; **played as
  a player would** in a real browser — desktop leg (real keyboard: start,
  walk into D1, real-key swing slays the Stalfos, purse books +5) and phone
  leg (390×844 touch, the pad's A-button `onTouchStart` path dispatching a
  held `KeyboardEvent(Space)`): zero page errors. Screenshots +
  `stalfos-play.mjs` in scratch.

`DEPTH: lane=a work=#13113`

## Driver law re-confirmed (harness notes)

- The sim samples `keys[code]` per frame — an instantaneous down+up inside
  one task is **never sampled**. Real-key legs must hold (`press(k, { delay:
  70 })` / `down`→wait→`up`); same law as QBert r2's synthetic-tap lesson.
- The pad's A button binds `onTouchStart/onMouseDown` and dispatches a real
  KeyboardEvent — a CDP `TouchEvent` dispatch on `[data-vc="a"]` with a held
  touch drives the sim; a sub-ms `tap()` does not.

## Playable now

- Zelda D1: the Stalfos drops 5 rupees where it falls; walk over it and the
  purse takes +5. Everything else in Hyrule unchanged.

## Next

- Zelda's README honest-gaps ledger is at **zero** — next Zelda work is a
  fresh scout round (play the game as a player, log new gaps) or whatever
  the ladder surfaces.
- `#12697` (lane:b, GRIND CITY ground default) is AWAITING Jon with deadline
  2027-01-01T22:00:20Z — not this lane's, but the sweep takes the default at
  deadline.
- Play script in scratch (`stalfos-play.mjs`, `pad-debug.mjs`) — rerun after
  sim edits.

No open question issues for this lane.