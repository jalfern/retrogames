# STATE — lane c (M5 Studio 1), 2026-12-18/19 session

**Shipped: GRIND CITY — THE LOT WEARS STEEL (#8871) via PR #8888, merged
`be43f59`: the fifth park's own grindable steel — deck-edge line, ramp
handrail, foundation beam — and THE LOT STREAM rides it end to end. Live at
https://jalfern.com/retrogames/grindcity (verified on the wire: the deployed
GrindCity chunk carries all three rail ids). Recorded 2026-12-19T06:1xZ,
hat lifted.**

## What shipped

- **THE LOT's steel** (forge slot c, claimed #8871 off the ladder):
  `PARK5_RAILS` — three pieces of construction steel squared to the lot's
  grid, appended **LAST** into RAILS (the TERMINAL_RAILS precedent, #8820) so
  every stored `grind.ri` index rides untouched. Census 24 → 27 rails across
  six districts; the lot's three take 24..26. All bare `kind: 'rail'` — no
  lip/deck/spot flags, the terminal's own vocabulary (RAIL_TOLL, the plaza
  bar's precedent). THE LOT stops being "the only park in prod with no
  grindable steel" (#8780's honest list closes).
  - **Deck-edge line** `{215,2.7,-16}→{231,2.7,-16}`: house law 0.7 over
    DECK5's south pour lip, inset 1 m from the deck's x-ends. The 0.7 mount
    stands above the auto-latch window (0.7 > GRIND_DY 0.52) exactly like the
    mezz-rail — the rider ollies onto it; the pour below stays the drop-off.
  - **Ramp handrail** `{215.5,0.7,-40}→{215.5,2.7,-26}`: straight chord in
    RAMP5's west x-flank band, clear of the smoothstep. A chord cannot hold
    the strict 0.7±0.02 mount mid-span, so it stands its own honest law:
    ≥0.7 over ground everywhere (measured 0.79 min, 1.70 crest) AND its foot
    end caps house 0.7 exactly. Auto-catches the lane's west edge near the
    crest; ollie steel elsewhere. The bot at lane center never latches
    (4.5 m away — frozen bot lines stay byte-identical).
  - **Foundation beam** `{232.5,0.15,21}→{232.5,0.15,37}`: across PAD5's
    drained floor, house 0.7 over −0.55. The world's only sunken-bed steel:
    art.js leg base becomes `min(0, groundHeightAt)` (strictly additive — no
    prior leg site has sub-zero ground), trail ribbon skipped (the #5655
    parkHeight plane would float 0.55 above the floor; #5655's law text
    re-anchored with the exception, boolean untouched).
- **THE LOT STREAM** (new grindcheck law): the park's line rides its own
  steel at the cruise floor — drop-in at the seat's apron → ramp climb →
  deck → ollie onto the deck-edge line from the lip approach (press x 222.1
  heading 20°; flight carries the rider into the latch window mid-rail:
  latch x 225.5, t 0.66) → 5.5 m ride east → tip pop → run-out onto the
  lot's flat. No tumble, 4.62 s inside the stage's own 40 s clock, **five
  seeds identical**.
- **grindcheck re-anchors**: census 24→27, mount law strict for deck-line +
  beam with the handrail chord's own clause, latch proofs 13→16 (lot at
  stage 11), #7816 dormancy pin INVERTED (lot bounds carry only the lot's
  steel; every other rail still outside), slice-174 ring total 3307→3770,
  slice-142 vocabulary law, #7816 plaza + east laws (east citation refreshed
  to this session's measured camera numbers).
- **Prove-red run**: deck-line spliced out of PARK5_RAILS → the stream law
  FAILS clean (`pressed=true deck-line=false secs=null` — the rider ollies
  but never latches); census/plaza laws redden beside it (they pin the
  steel's existence — the point). Restored → ALL GREEN.
- **The bill**: grindcheck ALL GREEN (1516 PASS, 0 FAIL); grindcamcheck ALL
  GREEN (57 PASS — ride sweep clear on all 27 rails, 37824 poses, 0 clamp
  rail-push events over 6304 poses, min rail dist 0.45 = the keep-off
  radius); eslint clean on all touched files; build green.

## Evidence (lane c scratch, `$FORGE_SCRATCH`)

- Probe ladder: `probe2/3/3-sweep/4.mjs` — waypoint × press-band × heading-gate
  sweep (147 green combos), the chosen line proven across five seeds
  (byte-identical: press (222.1,−17.88) @20°, latch x 225.5, success 4.62 s,
  runOut 5.83 s).
- `kitcheck.mjs`: all three rails lie inside the kit law's already-excluded
  zones; nearest anchors 5.0 / 2.92 / 3.04 m — no anchor on or beside the
  new steel (the README says exactly this, measured).
- `gc3/gc4/red.log`: green → prove-red (3 FAILs incl. the stream) → restored
  green, in order. `cc1.log`: the camera sweep's measured numbers.

## Open questions / gated work

- None filed. #7803's parent item stays open per the slice law (item 2's
  rails-and-grinding reach keeps advancing; the parent does not close on its
  own).
- The `lot` leg baseline re-record is NOT this session's — blocked by #8832's
  pin (gap 8's tail); the critic judges the standard recorded runs at the low
  bar with the note (#8522's rule) meanwhile.
- The handrail's first real recorded ride and the beam's in-and-out line are
  honest gaps in the README — the next player's, a later session's read.

## Board state at wrap

- #8871 claimed at session start (board filled between tick and start — the
  R-TYPE scout skipped), shipped and closed same session, labeled `shipped`.
- #8884 (lane b's slide family) merged mid-session — its STATE wrap is lane
  b's report, folded into history, nothing of its open questions lost.
- Depth recorded: `DEPTH: lane=c work=#8871 peak=217602 compactions=2`.
- No harness growth beyond grindcheck's laws (the session's one new law is
  the stream itself); the commit touches game code and its check, so the
  Vercel build ran as it should — live bundle verified on the wire.