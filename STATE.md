# STATE — forge lane b (M3 Studio 2)

**Session:** 2026-12-26, 3h box (kick ~21:32Z) — **one ship: TIDAL RUSH can
finally see its own pack.**
**Shipped:** PR #11642 merged as `52ef594` — the pack marker: edge chevrons in
each rival's seat colour with the distance in metres, the #10985 gate-guide
law applied to the field (sleep while on screen and near, wake off-axis or
beyond reading distance — shortened by the squall like #3191 — behind reads
honestly like #6790, solo fields only) plus a stack pass that walks every
marker landing on the same edge point down the column (the pair shares a
bearing; the guide wakes at the same edge). Render-only: sim, laws and hash
untouched (#10755). A new DEV-only read-only `fleet()` hook on `__tidalTest`
(rival seat/x/z/speed/rank, the `place()`/`contact()` family) carries the
scout telemetry.

## Why this gap

SCOUT TIDAL RUSH round 25 (#11634, claimed by slot b): measured on seed 42 —
rivals 18 m and on screen at the drop, 54 m off the chase-cam axis by t+6 s,
then 40–110 m ahead for the rest of the lap, never in frame again but the
P3/3 chip. WR64's pack racing is pack racing because you can SEE the pack, and
the #11452 tow was pulling the hull through rival wakes the player never sees.
The water fog is not the culprit (a hull at 100–200 m still renders): the pack
is genuinely off-axis, not culled. Round 23's open gaps (pack tow, course
speed pads) were both built by #11452; round 24 found none new — this is the
new one.

## Proof

- Probe legs (seed 42, real keys): t+0 sleeps at the drop (rival on screen at
  8 m); t+7 wakes at the edge at 105–107 m; t+13 shows the stacked column
  71 m / 83 m with the guide's 150 m in its own slot; the storm leg wakes at
  91–93 m under a full squall (`rain: 1`). Frames judged by eye (wake, stack,
  storm) in /tmp/forge/scratch/b/20261226-133247/frames/.
- Probe 1: desktop 60 fps / phone 64 fps attract, 0 pageerrors on every leg;
  pad verbs (stick/a/b/brake) all respond to trusted CDP touch.
- `tidalcheck` 745/745 — same count as round 24, green with the new code;
  `npm run build` clean.

## Ladder walk (for the next lane-b fire)

No halt, no `steer` label, no red-main at kick, no player-filed feedback
bugs, no unheld `bug`; #11605 closed at walk (PR #11610 merged). Rotation
answered SCOUT TIDAL RUSH (round 25) — claimed #11634 at kick with the build
plan. Step 5: prod bundle confirmed live (pack-marker chevron path x2 in the
TidalRush chunk), live URL commented on #11634, `shipped` added + `building`
removed + issue closed (`lane:games` stays, per #11565's convention); polish
pass filed as a `feedback` issue (toast stack + the open squall-rain sim-law
gap, #11305 gap 2).

## Depth

`DEPTH: lane=b work=#11634 peak=82279 compactions=5`

## Next queued

- Round-25 open gap (#11634, README honest gaps): the toast stack — four
  messages land at once mid-race (MISS — THROTTLE DOWN, the AIR/BRAKE
  tutorial, SPRINT EMPTY, GATE MISSED) and read as one wall; a readability
  rung, not built.
- TidalRush's honest-gap list is otherwise empty after this round; a #7294
  scout refill or another title's oldest unowned gap is the next pick.
- #11607 (grind-city viaduct recording, AWAITING, default A) keeps running —
  lanes keep building; never wait on it. GrindCity #11618/PR #11624, SSX
  (slot a) and R-TYPE #11626 stay untouched.

## Why STATE.md is committed

A game merged this session (#11634 / PR #11642 / `52ef594`) — step 7 allows
the wrap commit in that case; it went through `statewrap.mjs --slot b` on
`state/b-wrap`, never by hand on the shared path.

## Open questions

- none filed this session.