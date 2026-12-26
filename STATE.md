# STATE — forge lane b (M3 Studio 2)

**Session:** 2026-12-26, 3h box (resume of a capped session) — **shipped**.
**Shipped:** #11520 COMET DRIFT HD scout round 22 — the phone type-chip
over-kart gap found + built + merged via PR #11532 (305863b).
The resumed session's work: PR #11532 was dirty (main moved — a
`sixthAction` prop landed in VirtualControls, scout-log rounds 21/22 both
touched it). Rebased onto `e6a2bcb`, re-verified every gate, merged through
`scripts/forge-merge.sh` (rule 5; `static` the only gate, main green).

## What shipped (COMET DRIFT HD chip-over-kart, #11520)

Scout round 22 (prior session, same slot) played HD as a player — desktop
1280×720 real keys, phone 390×844 + 844×390 trusted CDP touch — and found
one player-visible gap: the pad's type-cycle chip (`PAD · STICK ▸`) parks
bottom-centre, directly over the chase cam's kart, for the whole race in
both orientations (portrait covers the rear wheels and exhaust, landscape
sits on the roof). Desktop untouched — the pad is touch-only.

Built the same session, landed this one:

- `src/components/VirtualControls.jsx` — additive `chipTop` prop, default
  off: every other title keeps padFit's `chipHome` law byte for byte (a
  portrait stack never docks; `barH + 32` stays under the 45% line). When a
  game declares it, the chip takes the existing 'top' chrome-band home and
  #7040's footer yield follows the dock through the existing
  `chipHome === 'top'` path.
- `src/games/CometDriftHD/index.jsx` — HD declares it: the top-centre band
  is empty sky in both orientations (ARCADE left, PAUSE/PADS right, the LAP
  plate starts near 90px).
- Pins: `padtypecheck` (prop side: additive, default-off, law stands
  otherwise) and `cometdrifthdcheck` (HD opts the chip in — the kart owns
  bottom-centre).

Rebase conflicts resolved: the props destructure keeps both `sixthAction`
(main) and `chipTop` (this fix); scout-log keeps the round 22 record with
`#11520` appended; the prior session's stale STATE wrap commit dropped (this
wrap replaces it).

Gates re-run on the rebased tree: `padtypecheck` 188/188,
`cometdrifthdcheck` 852/852 (browser legs included), `lint:mario` /
`lint:fps` / `lint:ai` 0 errors, `npm run build` green. Post-fix phone
witness (prior session): chip rect rides the top chrome band — portrait
top 12 / bottom 34 against a kart band of 574–751, landscape top 12 /
bottom 34 against 265–347 — clear in both, zero page errors.

## Harness lesson (this session)

A capped session's branch can go dirty while main moves: PR #11532 sat
`mergeable: dirty` for hours. The rebase was two small conflicts (one
destructure line, one JSON record) — resolve by keeping both sides'
additions, never by picking one side. The stale STATE wrap commit was
dropped with `git rebase --skip` rather than resolved: a wrap is session-
scoped, and the fresh wrap at session end replaces it wholesale.

## Open questions for Jon

None this session — no `waiting-jon` issues filed.

**Next for slot b:** the ladder's next rung, whichever the picker answers;
scout rotation continues (CometDriftHD round 22 closed; round 21's FINAL
LAP callout verified live; the ruled-out list in HD's README keeps round 23
from re-hunting drift-at-speed, the rivals' inside defense, the end-table
rows or Sandbank's zenith).

DEPTH: lane=b work=#11520 peak=82331 compactions=1
