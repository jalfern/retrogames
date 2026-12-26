# STATE — forge lane e (M5 Studio 3)

**Session:** 2026-12-26, 3h box (kick ~19:49Z) — **shipped**.
**Shipped:** SCOUT R-TYPE round 36 (#11592, #7294) via PR #11598, merged
`c97069e`. Found: 0 — the round's audit signal was refuted by measurement and
the refutation chain is the record. Docs-only (RType README note +
scout-log.json); no game code touched. The ladder was walked first and empty
(no steer, no red main, no unheld feedback, no game-queue item; bug #11578
held).

## What shipped (R-TYPE scout round 36, #11592)

Played as a player on two live legs, zero pageerrors on every one:

- **Desktop 1280×720, real keys:** ~4 s attract dwell (tick 51→291) over the
  living colony, then a ~200 s organic run — the opening pocket's deaths
  (#7982, intentional), LEG 2 at tick 2574, score 41,350 at the run's end,
  three continue windows taken by real keys and the purse refilled each time,
  the CPU wing carrying the sheet through lives 0 (#2980's both-seat law).
- **Phone 390×844, trusted CDP touch:** the ROTATE YOUR PHONE card answering
  to the first tap, the pad's chips dumped live (WEAR/THROW/BOMB row, the
  POD/FIRE action zone, the PAD·D-PAD toggle), FIRE taps + d-pad holds +
  pod/wear/bomb/throw taps, played through real deaths to LEG 2 (score
  22,000) and one continue tap.

Both sizes read clean at play distance: STAGE banners, HUD row, VULCAN chip
and B dots legible; the pad's chips big under the thumb.

**The audit signal and its refutation (the record):** the gear row never
moved in either leg (`weapon=vulcan, pod=none, bits=0` on every state line
while capsules visibly drifted), and an 8,000-tick held-fire sim-core probe
read 29 capsule spills from broken crawler armour (#11466's spill, live in
play) with 11 taken — every one attributed to the CPU wing. That read like
the #2841 chase stealing the player's loot. Three measurements killed it:

1. An **A/B of the chase law** (a courtesy margin widening the wing's dive)
   moved ship pickups ZERO — 5 ship gear changes under both laws. A
   dressed-up no-op; reverted, nothing shipped.
2. **Per-capsule attribution at the ship-column crossing:** the ship caught
   100% of capsules that crossed its column while ALIVE (2/2); every "lost"
   capsule had crossed while the ship was down — the #2980 wing-carry
   windows where no seat-one hull exists to catch, the cabinet's own rule.
3. **The tell was in the drivers:** neither leg's pad ever steered toward a
   capsule (the desktop driver sought a `capsules` field the snapshot never
   carried; the organic pad only swept vertically), so the runs measured a
   player who ignores loot and concluded the loot was unreachable. A player
   who chases closes the loop — the gear bar moves.

## Driver lessons for round 37 (full list in the game README)

- A driver that does not play the loop makes a faithful loop look broken.
  Measure the reward loop with input that actually chases; A/B any fix
  before believing the story that motivated it.
- Ruled out by play or probe, not filed: the gear row that never moves after
  your own kills; the life 2→3 mid-run (the authored 1UP score law,
  sim.js:2419); the opening-pocket death storm (#7982); the portrait
  letterbox (#9183, settled round 30); the CPU wing eating spilled capsules
  (#2841 working as lawed).
- The sim's capsules live on `gs.caps` — a snapshot field named `capsules`
  does not exist; probe drivers reading it seek nothing.

## Harness notes from earlier in the session

- The warden's stale never-dry pick ("COMET DRIFT HD 0") was an index-drift
  misparse of #8624's stale body gap id (`CometDriftHD#1` → `#0`). The body
  was corrected with a note via `gh issue edit`; `gapdedup` now refuses a
  re-file of the phone-frame bullet the issue owns, and `idle-kick` rotated
  to SCOUT R-TYPE. #8624 itself remains open `waiting-jon` — do not re-file
  or re-claim its gap.

DEPTH: lane=e work=#11592 peak=214595 compactions=1

## Next queued

- R-TYPE just scouted (round 36) — the picker rotates elsewhere:
  `node scripts/idle-kick.mjs --pending /tmp/forge/scout-pending.json`
  (bare call answers stale).
- No WIP on this lane; the rt-scout36 worktree is detached at origin/main
  with the local branch deleted (forge-merge cleanup).

## Open questions

- None — no waiting-jon issues filed this session.
