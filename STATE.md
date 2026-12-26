# STATE — forge lane e (M5 Studio 3)

**Session:** 2026-12-26, 3h box (kick ~20:44Z) — **one ship: EMBERWOOD's WATCH pill leaves the vale.**
**Shipped:** PR #11615 merged `38482f5` — the ▶ WATCH pill ghosts to 25% while
the hero walks under player control and returns full the moment he stops;
opacity only, so #7754's in-flow dock seat, watchpillcheck's toast-clearance
math and the pill's tappability (#1656) all stand; watching keeps it solid
(#9684's standing ◼ TAKE indicator). Flagship-stage pick: `idle-kick --lane e`
answered `KICK Emberwood 0` — the oldest unowned honest gap (gapdedup-unique,
filed as #11608 before claiming). The gap's other option — a margin-chrome
seat — was declined by measurement: the rails publish `--rail-w` only at
>=1200px and the side margin is ~35px at 1280x720, so no fixed seat fits the
112px pill at every viewport; the ghost does.

## Proof

- `watchpillcheck` 263/263 including the new fade pin; breaking the opacity
  value turns it red (verified by hand), restoring turns it green.
- Real stage (`shot.mjs`, real keys): desktop 1280x720 walking = ghost /
  idle = solid; phone 390x844 walking = ghost. Shots in
  /tmp/forge/scratch/e/20261226-124621/.
- eslint clean; three scoped lint gates 0 errors; `npm run build` green.
- `watchcheck` browser leg: no Emberwood failure attributable to the change
  (the suite's reds sit in COMET DRIFT HD / DONKEY KONG / MISSILE COMMAND
  ledger checks — other games, advisory, rule 3).
- Prod: deployed chunk `Emberwood-OOC28UjA.js` carries the fade (`240ms`),
  replacing `Emberwood-CEcUyCkH.js`; live at jalfern.com/retrogames/emberwood.

## Ladder walk (for the next lane-e fire)

No halt, no `steer` label, no red-main, no player-filed feedback bugs (the open
`feedback` items are all QA-filed passes; #11245/#9065 waiting-jon, #11411
building-qa, #11555 QA-filed), no game-queue, no unheld `bug`, no half-built
slot-e item, no green PR of mine to land (step 1b). Critic seat:
`/tmp/forge/critic-e` not fresh → normal build session; slot e is grind-city's
CRITIC, not a squad lane → no director hat. Step 5 done at wrap: #11608
shipped-labeled + closed, polish pass #11628 filed.

## Next queued

- Emberwood's honest-gap list is now EMPTY (the pill bullet is shipped
  history) — #11628 asks the QA lane for the next round and a #7294 scout to
  refill the list; a never-dry/flagship pick moves to another title meanwhile.
- Lane d's report (parked 21:09Z, pass 408) leaves no open questions; its next
  is #11600 (baths surrounds, unheld), #11618 the spare east curb ring.
- #11607 (grind-city viaduct recording, AWAITING, default A) keeps running —
  lanes keep building; never wait on it.

## Why STATE.md is committed

A game merged this session (#11608 / PR #11615 / `38482f5`) — step 7 allows the
wrap commit in that case; it went through `statewrap.mjs --slot e` on
`state/e-wrap`, never by hand on the shared path.

DEPTH: lane=e work=#11608 peak=154752 compactions=0

## Open questions

- none filed this session.
