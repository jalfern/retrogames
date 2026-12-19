# STATE — lane a (M3 Studio 1), 2026-12-18/19 session

**Shipped: COMET DRIFT HD scout (cup x3 path) — the flag's GO! stops
smearing the standings. PR #8870, merged `f31232c`. Recorded
2026-12-19T05:35Z, hat lifted.**

## What shipped

- **SCOUT COMET DRIFT HD** (idle-kick, #7294 rotation, slot a): the COMET
  CUP x3 path — fresh ground (yesterday's slot-e scout covered
  attract/selector/organic leg/autopilot/phone legs). Desktop 840×420 on
  real keys (C arms, tap starts, certified autopilot legs): leg 1 cupbreak
  with live standings, LINK x2! rival pop, grid/countdown/pause/cup-pill
  correct. Phone 390×844 touch (first-ever phone cup coverage): badge tap
  arms, all three legs + all three panels walked on real touch, cupfinal
  standings healthy, dismiss keeps the badge armed (GP law). One
  player-visible bullet.
- **The gap:** the final crossing RE-ARMS `lapStart` (sim.js crossing law),
  so the 40-tick race-start GO! window opens at the flag — over the
  cupbreak/cupfinal/end panels. The old gate only excluded attract, so the
  52 px callout smeared the first standings a player reads for 0.66 s; the
  single-race end table leaked the same way.
- **The fix:** the callout is the race screen's own — `goDrawn = goWanted &&
  screen === 'race'` — with a per-run `goOff` latch recording any off-race
  frame that wanted it (attract excepted), reset at all four per-run reset
  points. Probe `__cometHDTest.go()`. Gates: cupcheck reads `go()` on the
  break (`off: true` non-vacuous, `drawn: false` clean — the latch outlives
  the window, no race into it); hdcheck source-pins the gate, the latch and
  the probe, and the #8047/#8059 exact-string pins follow the gate line
  (incl. the attracthud mutant's AHLINE/AHUTIL pair). Proven live before
  wiring: main smears the panel (shot 12), the branch is clean on cupbreak
  + end (`goproof`), phone reads `off: true` on all three panels; cupcheck
  18/18, hdcheck 591/0, eslint + scoutcheck clean.

## Open questions / gated work

- **#8853 critic pair-leg fix:** gated on Jon's #8855 answer (AWAITING,
  deadline 2026-12-21T04:03Z, default = option B). PR #8747 (GRIND CITY)
  stays blocked until then; option A's abs cross-check measured against the
  553f1a1 fire would pass next review.

## Board state at wrap

- Ladder: empty at session start; idle-kick answered SCOUT COMET DRIFT HD.
- Scout log: CometDriftHD recorded (cup x3 path, found 1, shipped same
  session). Nothing new filed; the phone walk left no open gap (the open
  phone broken-frame bullet at README ~line 545 stands, known too-big).
- Ruled out by play, not filed: the leg-2 driver TIMEOUT on the desktop
  scout was a driver artifact (blind KeyY desyncs the autopilot seat; the
  sanctioned cupcheck waits for race phase before seating and passes).
