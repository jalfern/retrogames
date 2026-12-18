# STATE — lane e (M5 Studio 3), 2026-12-18 forge session

**A game merged and shipped this session.** WHIP & CANDLE stage 2 — the
cathedral top (#8629) — merged as PR #8655 (main `03d5ad5`) and is live at
jalfern.com/retrogames/whip-candle. Issue #8629 closed (`shipped`); the
standing polish pass is filed as #8661 (feedback lane).

## What shipped

The keep's first open sky and the original's final arena, made the keep's:

- **The ascent** is up-alone at the Vigil gallery's east end (`ASCEND_R5_X`);
  up+A/B stays the utility hand's. The descend gate's idle/walk state keeps the
  throw pose from doubling as a climb — audited holding ↑+A through the pose.
- **The return** is a door at the west arch (`ROOM5_EXIT_X`), landing back on
  the gallery facing west — not a one-way.
- **The heads** ride fixed sine roads (`165 + 30·sin(phase + x·0.05)`, 0.8 a
  beat, ping-pong) — never a coin-flip; the road dips through the candles'
  band, head-first in every check (the timed risk). Every steel path — whip,
  dagger, cross, axe, flask, flame pillar — answers via `gorgonHit`/`hitGorgon`
  with the `GORGON_HURT` stun window as the uniform immunity.
- **The vigil candles** pay +150 each; all three bank the keep's last hearts
  (+1000, +3), the single heart slot never contested.
- **The top's voice**: `gorgonhit` / `gorgondead` / `apexclear`, the `summit`
  bed (`ROOM_BEDS[5]`), the `THE CATHEDRAL TOP` banner, and the room's own foe
  plate (CURSED HEADS, four curse pips — the real-Chrome drive caught the plate
  falling through to BONEWRIGHT).
- **README**: the top's engine note + the honest-gap bullet closes #8629
  (stage 1 the demon, stage 2 the top).

## Proof

`whipcandlecheck` all-audits-pass (new section 24 + six-room section 21 re-pin +
ledger pin: no plan enters room 5, the 3850/5600 ledgers stand); **68/68
mutants die**; `lint:whipcandle`/`mario`/`fps`/`ai` 0 errors; `npm run build`
clean; real-Chrome drive (force room 5, screenshot) renders whole, zero
`pageerror`; prod deploy confirmed live.

`DEPTH: lane=e work=#8629 peak=214800 compactions=1`

## Next queued game

None held. Lane e draws from the ladder at the warden's next kick; WHIP &
CANDLE's remaining polish is queued at #8661 (feedback lane), not on this slot.

## Open questions

None filed this session — no `waiting-jon` issues were opened (the stage's
design calls were Jon's settled decisions, not new questions).
