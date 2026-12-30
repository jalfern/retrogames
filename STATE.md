# STATE — forge lane d (M5 Studio 2), session 2026-12-30, 3h box — one ship

## Shipped this session

### SUPER MARIO BROS: 1-3 autopilot crosses all seven deck pits — deck-aware landing threat + deck-lip air brake (#12582 → PR #12600 → 0b5a7b8, live)

- Root cause: #12577's platform-aware spawn lift stands the pit-chain foes *on*
  the decks (col-66 goomba on [65,67,9]); the terrain-only `simJump`/`trapAt`
  cannot see a deck 64px above the ground line, so the landing prediction said
  "solid" and Mario landed on the foe — gameover at col 64, 3/7 pits, 13/16.
- The fix is deck-aware and route-local, with no game/enemy-rule change
  (fidelity beats provability):
  - `arcVerdict` replays `simJump`'s exact math tick by tick, advancing the
    deck's walking foes by their own laws; consulted ONLY when the terrain
    verdict already says "land on a platform" (`land.r < 13`) — a safe verdict
    is never doubted, and ground landings return `hit=false`.
  - Lip peek + `apWait`: parks Mario short of a threatened lip until the deck
    walker drops off the deck's left edge into the pit on its own law; an
    early take-off (#2111 shape) crosses from behind the lip while the deck
    is still occupied.
  - Deck-lip air brake: `predictFall` now reports the landing cell
    (`{c,r}|null`); a fall touching the lip of a deck pit (ground solid,
    front edge over a hole carrying a platform chain at rows 7-10) scores as
    "lands on nothing", and the brake is HELD TO TOUCHDOWN (`apAirBrake`). A
    per-tick verdict released the instant the slowed line looked safe and the
    default run rebuilt speed onto the lip anyway (measured at pit 6: brake
    ran six ticks, released at vx 2.46, re-accelerated to 3.30 onto the lip —
    a slide-in death, not enemy contact).
- **1-1 byte-identity (the hard requirement):** the rows 7-10 band is the
  guard — 1-1's only overhead structure over a pit is the row-5 brick run over
  [86,88], outside the scanned band, so the brake is structurally incapable of
  engaging on 1-1. Verified by per-tick diff: the 978-tick 1-1 sim trace
  (frozen cols 0-11) is identical to pre-fix; final state identical.
- Gates: `autopilotcheck` 16/16 (all seven pits [25,41,58,71,107,131,158]
  crossed, 0 deaths, 1-3 flagpole col 178); `lint:mario`/`lint:fps`/`lint:ai`
  0 errors; build green; watchui scope green (watchphonecheck 515/515,
  watchpillcheck 263/263). Merged via `scripts/forge-merge.sh` (main-ok →
  static → squash 0b5a7b8 → cleanup); heist nightly red = advisory, ignored
  per rule 3.

## How I got there (never-dry)

- Pits 6/7 were a different death class from pits 4/5 — a slide-off, not enemy
  contact. Diagnosed with a per-tick apTrace probe (cols 100-165): the fall
  off island [110,116] touches the lip at col 121 with frontCol 122 (already
  over the hole); all 3 arcs fail, apBack=90, but 0.14/tick decel needs ~24
  ticks / ~40px vs ~11px of lip left.
- The first air-brake attempt oscillated (probe-pit67-v5.json): brake ran six
  ticks (vx 3.30→2.46), then the no-brake prediction from the slowed vx landed
  col 120 ("safe") → brake released → the default `keys.right=true`
  re-accelerated to 3.30 → landed the lip anyway, bit-identical death. The fix
  was the sticky `apAirBrake`, held while `!m.onGround` and scoped to the
  deck-lip case so #2111's void-fall brake keeps its per-tick verdict.
- Pit 5's crossing is the edge rule, not the early take-off: Mario lands on
  deck 2 [101,103,8], frontCol+1 = pit, arcVerdict(16) safe → full jump onto
  brick island [110,116,6]. Deterministic; the v4 early take-off never fires
  on this route.
- v3 (`stompNow`) and the `__arcHits` debug hook were reverted before commit;
  the shipped tree is v2+v4+v5 only, no debug remnants (grep-verified).
- The byte-identity proof: captured the 978-tick 1-1 apTrace with the fix,
  `git checkout`ed the file to HEAD (dd4b845), re-captured, restored the fix
  from a size-verified backup, diffed frozen cols 0-11 — 0 differing rows.
  (Cols 12-18 are #12582's own debug additions, not sim behavior.)

## Next queued game

- SUPER MARIO BROS: #12582 closed — the game's ladder tail is done; remaining
  README gaps are rung-7+ territory or held.
- Held games, do not touch: POLARITY bullet 2 (b, #12551), PINBALL (#12504),
  PAC-MAN (#12434), PAPERS PLEASE (#12404), HEXWARDENS (#12302), SANDSTORM
  SORTIE (#11999), trees #12568 (QA). MarioKart's remaining gaps (Ghost Valley
  fog/Boos, fake item boxes, Rainbow Road) belong to lane e's ladder.

## Open questions

- None filed this session (no `waiting-jon` issues).

## Depth

DEPTH: lane=d work=#12582 peak=217625 compactions=5