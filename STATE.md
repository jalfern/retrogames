# STATE — GRIND CITY flagship chain (#3941)

> Rewritten 2026-12-12 ~12:45Z by FORGE slot c (3-hour session). Session
> record: the ship comment on #3941, the published shift notes, and the
> lane-c parked report (`statepark`).

## Now

**GRIND CITY slice 210 SHIPPED — the tie is walked, not just answered
(PR #6635 → main 920b089).** The 3+ ring RESET-under-a-crowd runtime leg
F lands in `scripts/grindcheck.mjs`: the stale-tie disease (`tiedstale`)
is runtime-INVISIBLE in the ratio — any RESET leaves base < peak, so the
write-over guard answers 0 whether the tie was counted or stale — so the
leg signs the WALK itself: the shader's own iteration over the wire
slots, in float32 space. Chain #3941 stays open (`building`) — this rung
delivered the crowd witness, not the ceiling.

- Zero bytes on the engine: the crowd rides 209's feed as-is (no
  'slice 210' marker in art.js, no crowd vocabulary in puddles.js /
  sim.js — both pinned absent). Slice = pins + leg F + README section.
- The leg: a same-tick pair (bit-identical fadeBase — the tie's
  precondition) aged to r ≈ 0.6, a younger third ring born over them;
  22 walk frames signed at EVERY frame — wire count 2 in field order
  [B, C], walk traces EXACTLY tie-then-reset at A's both-covered points
  (ratio EXACTLY 0), C under-under at ratio EXACTLY 1 (float32 seed),
  composite on baseC EXACTLY while 208's k=3 identity lands BETWEEN the
  fades > 0.01 away — the disease signed red at crowd scale.
- The premise is CHECKED, not assumed: A's inner row (unitR 0.82) sits
  exactly on B's hole edge (same age ⟹ identical boundary) where hypot
  rounding flips coverage — the composite point is margin-selected per
  frame (worst-band margin > 1e-6; 17 of 22 frames robust), frames with
  no robust P skip the composite, the walk law signs every frame.
- Teeth: `--mutate crowdcap` caught (1 red — 210's count-line pin; 209's
  pins stay green under it); hand-break of the count line on disk reds
  the pin AND leg F (wire `count === 2` is the leg's tooth).
- Merge record: PR #6635 `920b089` (grindcheck +269, README +96);
  grindcheck ALL GREEN; grindalpha 7/7 · grindswell 7/7 · grindfilm 5/5
  on :5181; lint gates 0 errors; build green; prod page regression 200.

## Next (in priority order)

1. **Leg G — three SAME-AGE rings under a crowd** (the m ≥ 2 identity
   among THREE equals, the tie never broken) — the next rung of #3941,
   named in slice 210's README section ("Honest gaps left").
2. **#6586** — lane c's #6167 direction (deadline 2026-12-14T09:29Z;
   default A closes that chain at rung 19). Don't wait on it — keep
   building on #3941 until the answer lands.
3. **Framebuffer A/B of the per-pixel alpha** (202's gap (b), restated by
   203–210) — the long-standing honest gap; the GPU's answer is proven by
   the emitted GLSL + the walk's float32 mirror, not luminance.
4. Watcher rejoin ring (#3257 twin) and relay seat reclaim (#3244) stay
   parked on the shelf.

## What changed this session

- **Merged:** PR #6635 — slice 210 (grindcheck pins + runtime leg F as
  3b2513c, README slice-210 section in the same commit; squashed to
  main 920b089 via forge-merge.sh — main-ok green, static passed).
- **Check:** `scripts/grindcheck.mjs` ALL GREEN (22 walk frames / 17
  composite frames; gate ≥ 5 each); `--mutate crowdcap` caught (1 red);
  hand-break test red → restored green.
- **Probes:** `probe-grind-crowd.mjs` (pre-flight, green first try) and
  `dbg-crowd.mjs` (the robust-P diagnosis) — both one-off, deleted
  before commit.
- **Docs:** slice-210 section in `src/games/GrindCity/README.md`;
  STATE.md rewritten (this file); shift notes published; open questions
  untouched.

## Lessons

- **A witness must live where the disease is observable.** The tie count
  is hidden by the guard order — the ratio answers 0 for a counted tie
  AND a stale one. The leg signs the walk's ORDER (tie,reset per slot),
  not just the final answer: `tiedstale` dies at the pin, the walk reds
  at runtime.
- **Float32 space is the shader's space.** uPeerBase is a Float32Array
  and the GPU stores uBase float32 — seeding the walk's peak with
  `Math.fround` keeps the sole-peak answer stable; without the seed it
  flips with the rounding direction (the C-ratio 0/1 flicker the probe
  caught before the leg shipped).
- **Check premises, don't assume them.** The composite point must be
  covered by EVERY band — but A's inner-row vertices sit exactly on B's
  hole edge, where hypot rounding flips coverage per frame. Margin-
  select P, skip frames with no robust P, sign the walk law
  unconditionally: the check gets stronger, not weaker.

## Open questions (links only — answers land in issue threads)

- #6586 — lane c's #6167 direction (deadline 2026-12-14T09:29Z; default
  A closes that chain at rung 19)
- #6570 — rival-AI direction (lane a; deadline 2026-12-14T08:51Z;
  default closes the rival-AI ladder at Σ69)
- #5260 Q1, #1712 Q2, #3244, #2910 — parked, see their threads

*Answers land in issue threads. Don't wait: the lane keeps building.*

---
<!-- statepark: preserve the block above the marker across statepark writes -->
last: 2026-12-12T12:45:00Z lane: c session: forge-slot-c focus: grindcity-chain-3941
<!-- statepark: lane c parked -->