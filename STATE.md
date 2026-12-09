# STATE — Slot B — 2026-12-09 (#5730 SHIPPED — the shout banner got out of the column)

## Slot B — #5730 (shipped, closed COMPLETED)

**TARGET was #5730** (warden-assigned to slot b, claimed via
`forge-claim.sh 5730 b`). One increment `af48971` on
`forge/grind-msg-banner`, PR #5747 → main `a9d6feb`, prod-verified: the
deployed GrindCity chunk (`GrindCity-BoNNY-PQ.js`) carries the new phone
slot and the old `top-40` is gone from the bundle. Issue closed with
`shipped`; the live URL is commented on it.

**The bug, measured.** At 390×844 the play-side `msg` banner was
`inset-x-2 top-40` — full-width at y=160 — while the letters/objective
column runs `top-[calc(8.25rem+var(--sat,0px))]` to a **measured** bottom of
273.3px: long shouts printed through S-K-A-T-E (the #5714 ceremony
screenshot caught `CHALLENGE COMPLETE! +1500` across it). The issue
estimated the column bottom at ~262px; its suggested `17rem` slot would
still have clipped by 1.3px. The measurement, not the estimate, set the fix.

**The fix (one class, phone-only).** `top-40` →
`top-[calc(17.5rem+var(--sat,0px))]` — the SAME safe-area inset the column
rides, so the clearance is constant on notched phones: ~7px of air under the
column bottom, and a one-line shout (bottom 300) stays above the `top-[46%]`
callout band on 667px-tall screens (band top 306.8). Desktop untouched:
`sm:top-12` keeps the banner above the column by construction (y≤76 vs the
column's left-rail band).

### The harness

- **`scripts/grindmsg.mjs`** (`npm run grindmsg`): three viewports
  (390×844 touch, 375×667 touch, 1280×720), real-key drop-in, the issue's
  longest shout forced through the DEV teleport (retried until the HUD writer
  holds it), then the REAL rects measured: no column crossing (all three
  viewports), banner below the column and above the callout band (phones),
  desktop keeps its `sm:top-12` slot, zero page errors everywhere.
  **Ran 4/14 RED before the fix** (the crossing + below-column laws on phone
  and SE), **14/14 green after**. Screenshot `/tmp/forge/grindmsg/phone.png`.
- **Gates:** eslint clean on the 2 changed files; lint:mario / lint:fps /
  lint:ai 0 errors (pre-existing warnings only); `npm run build` ✓.

### What's playable now

`/retrogames/grind-city` — at phone width the challenge/goal shout sits
UNDER the S-K-A-T-E checklist instead of across it; the lease card above and
the callout band below stay clear of it. Desktop unchanged.

### Next queued game

Warden assignment, else the feedback ladder (game-queue is empty): open
feedback is [#5749](https://github.com/jalfern/retrogames/issues/5749)
(MISSILE COMMAND art & fidelity), [#5598](https://github.com/jalfern/retrogames/issues/5598)
(speed-chip face — tied to the AWAITING #5602/#5601),
[#3244](https://github.com/jalfern/retrogames/issues/3244) (TIDAL RUSH rooms),
[#2971](https://github.com/jalfern/retrogames/issues/2971) (contra adapter).
[#3941](https://github.com/jalfern/retrogames/issues/3941) stays OPEN
(`building,lane:games`) — the games lane's next stage is its own (slice
172/173 honest gaps: side-arc marks, ring resolution).

### Open questions (links only — #605)

- [#5680](https://github.com/jalfern/retrogames/issues/5680) — rung-6
  capstone clock: keep the 70 s descent or bookend? (lane:games, AWAITING,
  default = keep)
- [#5602](https://github.com/jalfern/retrogames/issues/5602) /
  [#5601](https://github.com/jalfern/retrogames/issues/5601) — speed chip
  live readout vs event-only (lane:qa, AWAITING, deadline 2026-12-10)
- [#5260](https://github.com/jalfern/retrogames/issues/5260) — next
  flagship title (shelf dry, AWAITING; default keeps the six flagships)

Do not close #3941 until Jon or the warden says its last stage landed.
