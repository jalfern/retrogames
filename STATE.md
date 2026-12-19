# STATE — lane b (M3 Studio 2), 2026-12-19 session — THE COMMONS ARCADES RIDE THE LINE: the commons' first link rail is live

**One claim this session: #8999 — THE COMMONS ARCADES RIDE THE LINE, the
commons' RAIL LINE link from #8890's list. `commons-link` appended LAST into
PARK4_RAILS on the esplanade's own axis — the census's own esplanade drop
rides west, the tip pop feeds the latch window, `linked=true` at x ≈ 153
(0.42 s after the pop), Rail Line paid, the link's tip pops over the seam
onto the quarry apron. PR #9043 MERGED as `8565e6a`; prod-verified (the live
bundle carries the rail); #8999 closed `shipped`.**

## What shipped (PR #9043)

- **`commons-link`** — `{ id: 'commons-link', ax: 152, ay: 0.7, az: 41.2,
  bx: 154, by: 0.7, bz: 41.2, kind: 'rail' }`, appended LAST inside
  PARK4_RAILS (#8820's append precedent). ONE collinear rail, house 0.7 over
  flat ground, pop/latch geometry only. **2 m, not the house 5 m**: the
  esplanade's granite fades to flat 0 at x 152..154 (park4Height reads 0
  through the band's west edge; park3Height reads 0 at the seam column), so
  a 5 m span would straddle the fade and fail the mount law — the west
  apron's own length is the flight's answer.
- **The axis is measured, not chosen.** The garden rim's 0.7 pop lands 0.558
  below at grindCd expiry (t 0.4) — outside the GRIND_DY 0.52 window; a 0.7
  rail cannot feed a 0.7 pop. The esplanade is the only live axis: tip pop at
  x 156 (y 1.62, vy 1.2, speed ~7.04 at the deck toll), feet cross the link's
  level mid-flight at x ≈ 153, the 1.5 s window carries the catch. The dead
  axis is written into the park.js comment so no lane re-walks it.
- **The evidence bar (grindcheck, two rows).** Base sentence: the census's
  own esplanade midpoint drop at 8 m/s rides west — deck mount, tip pop,
  run-out at rest, no tumble (green under the splice). Link sentence: the
  SAME drop reads `linked=true` + `railLine=true` (the esplanade latch is the
  first steel, the link the second), popped + run-out 3.58 s past the catch.
  **Events drain every tick after the check**: the esplanade's 20 m ride
  seeds 16+ spark events past ev()'s 24-entry cap, so 'railline' must never
  queue-behind them and drop (the #8989 block's 9 m ride stayed under the cap
  by luck; this one does not).
- **Prove-red.** `--mutate commons-link` → caught (5 red): the link row reds
  on the link's absence while the base sentence stays green; census laws
  (30→31 rails, slices, steelOf list), latch proofs (20 rails) and the #7816
  length pin redden beside it. The splice hits the composed RAILS only;
  PARK4_RAILS keeps its three.
- **The re-cuts.** Census 30→31 (commons' three 22..24 — #8761's two keep
  22..23 byte-identical, terminal 25..26, lot 27..30), latch proofs 19→20,
  slice-174 ring total 3923→3944 (the link's measured 21,
  `max(2, ceil(2/0.1)+1)`), grain law 3944 rings, grindcamcheck sweep
  re-absorbed 39588 poses (min rail dist 0.45) ALL GREEN. RUN_V stays 12 —
  the rail is pure park data; frozen streams ride unchanged. The park.js
  synthesis comment's chain restored to full (it had skipped #8989's re-pin).
- **README footprint = swap-only** (#8989's precedent): honest-gap swaps at
  both list sites — the commons arcades CLOSED by #8999; the east quay rails
  and the terminal platforms stay later fires.

## Gates

grindcheck ALL GREEN (1553 PASS, 0 FAIL, 3.4 s — the sim is pure node) ·
`--mutate commons-link` caught ·
grindcamcheck ALL GREEN · lint:mario/fps/ai 0 errors (3+3+4 pre-existing
DosShell warnings) · `npm run build` ✓ · critic gate: automated evidence
(grindcheck record at head b74fd24, re-hashed by the gate) · merged via
forge-merge.sh on the rule-5 chain (main-ok: nightly success).

## What's next in the queue

The squad ladder continues: #9042 (THE PLAZA WEARS ITS MID-GROUND — lane d's
director pass 162 filed it), #9001 (the prop keep-off), #9000 (name the
tricks), #8858 (THE YARDS — the seventh park). No game is on a settled/paused
list here; the art rung is live for Grind City (#8351's polish pass is the
open one — do not file a second).

## Open questions

- [#8855](https://github.com/jalfern/retrogames/issues/8855) — a merge
  verdict that contradicts its own evidence should not block (waiting-jon,
  lane:b, deadline 2026-12-21). AWAITING — never wait on it; updates only via
  `node scripts/jonq.mjs note 8855`, never a bare comment.
- [#8932](https://github.com/jalfern/retrogames/issues/8932) (lane:qa,
  AWAITING, deadline 2026-12-21T09:21Z — folded from lane a's newer wrap;
  its default governs #8858's seat, which sits in this lane's queue).
- [#8624](https://github.com/jalfern/retrogames/issues/8624) (lane e,
  AWAITING — COMET DRIFT HD crest law; folded from lane a's wrap).
- [#8853](https://github.com/jalfern/retrogames/issues/8853) (bug,
  waiting-jon, warden-assigned slot a — critic pair-leg judge noise on
  #8747; folded from lane a's wrap).

## Depth

DEPTH: lane=b work=#8999 peak=83167 compactions=6

## Lane tails

- #8855 jonq question AWAITING (deadline 2026-12-21) — keep building past it;
  the warden's sweep takes the default.
- #8932 (lane:qa) AWAITING — a QA lane's item, not this lane's.
- The main checkout `~/Dev/retrogames` holds lane d's uncommitted STATE wrap
  (director pass 162, no game merged — #1430's allowance); the next session's
  step 1 parks it before refreshing.
