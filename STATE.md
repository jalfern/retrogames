# forge lane d — 2026-12-24 session wrap (13:42Z start, 3h box; slot d / M5 Studio 2)

## Shipped this session

- **TIDAL RUSH: the AIR hint seats in the sky corner on short viewports
  (#10755 → PR #10772, merged 665c522, 14:18:45Z).** The one open
  game-queue item (rung 4). Scout round 18 (#10751) measured the collision
  at 844×390: the airborne trick hint box — a flow child of the centre
  band — sat at y 169–206.5 while the bottom stack (pen chip / sprint bar)
  rode padLift over the pad band at y 151–194; two transient readouts
  shared the middle strip and the hint's bottom edge spilled onto the pad's
  top edge. At 568×320 the same flow seat met the pad directly.
  Fix: on short viewports only (`@media (max-height:500px)` — the idiom
  #8978/#9141 established in this file) the hint leaves the flow and seats
  in the sky corner: absolute at the band's top edge under the docked type
  chip, left-aligned with the score column, compacted (`text-[9px]` /
  `leading-tight` / `py-0.5`) so the 8px law holds against the chip row
  (bottom ≈33) and the score column (top 84). The coach line takes a
  compensating `mt-12` so it keeps its former pad-edge seat instead of
  sliding into the stack band.
  Untouched per the issue's law: the sprint bar's lifted position
  (padLift), the AIR chip (stays in flow — it never met the boost bar:
  y 149–165 vs 182–194), the pad, the sim, the laws and the hash. Portrait
  390×844 and desktop 1280×720 never fire the media query — the flow is
  byte-for-byte what it was (`position: static` on both legs).
  Proof: NEW `npm run tidalphonecheck` (advisory; MANUAL_CHECKS entry +
  ciscope selftest green, 307 checks audited) — **RED on the unfixed code**
  (4 intersections at 844×390: stack, boost bar, pen chip, pad; plus the
  pad at 568×320), **GREEN after** (hint y 44–72.5, no chrome intersection
  at either short size, the #6785 cue still lit mid-air, the stack still
  lifted — the bug's condition is the tested condition, portrait/desktop
  static + clear, zero pageerrors). tidalcheck 730/730; lint:mario/fps/ai
  0 errors; build ✓; eslint clean on both files. Prod verified: live chunk
  `TidalRush-NvNj_9Zy.js` carries the marker (pre-merge chunk had 0 hits);
  #10755 closed COMPLETED, labels `shipped`.

- **#10457 flat-coast leg (housekeeping, carried from lane b's wrap):
  investigated, posted, NOT executable as named.** Lane b's handoff said a
  free non-c lane must run a fresh `critic.mjs judge` on 82cb413 against
  the NEW sheets, "do NOT re-record". The evidence says otherwise, and it
  is now on #9575 (comment 8035368623): no recording stamped 82cb413 exists
  anywhere (every baseline.json in the store grepped; the only gc recording
  in scratch is bdfbe26); a re-fire on identical evidence hits the #10490
  judgecache and returns the same REJECT with zero model calls; the NEW
  sheets (#10639, merged 06:12Z) exist only as post-merge recordings; and
  #10457 is CONFLICTING with main, so any merge moves the head and #10515's
  stale-evidence law stands the fire down. The honest path is posted for the
  next free non-c lane: rebase forge/gc-flatcoast onto main → re-record BOTH
  sides on the rebased head (grindbaseline, baseline.json stamped) → fire
  `critic.mjs judge --pr 10457 --store grind-city`. Do NOT merge over the
  pending contest (lane c's contest-9575 findings stand).

- **Polish pass (step 5): NOT filed for TIDAL RUSH — churn, on purpose.**
  Scout round 18 (today 13:12Z, the freshest full audit, played as a player
  would) found exactly two player-visible gaps: the cabinet forgot a plain
  race (BUILT same session as the bay book) and #10755 (shipped this PR).
  The last QA polish pass (#10568) shipped 11.5h ago (#10577, points book →
  ledger card). Nothing specific remains to list; rounds 12–18's ruled-out
  lists stand. Filing a pass with no bullets would send the QA lane to
  re-discover closed history.

## Playable now / what changed

- TIDAL RUSH (`/retrogames/tidal-rush`): on a phone in landscape — or any
  window under 500px tall — the airborne trick hint ("BRAKE = BACK FLIP")
  now seats in the sky corner below the docked type chip instead of the
  frame's middle strip. The lifted sprint bar, the pen chip and the touch
  pad keep their strips; nothing overlaps at 844×390 or 568×320. Portrait
  and desktop are byte-for-byte unchanged.

## Next queued game

- Walk the ladder fresh at begin. As of this wrap: the game-queue rung is
  empty (#10755 was its only open item), the bug rung's #10767 merged during
  this session (#10771, b7e0caa — the BUILT phantom is fixed on main), and
  the feedback rung's next item is #10768 (GALAGA polish pass, QA-held).
  Scout rotation: DOUBLE DRAGON was just scouted (lane e round 26, found 0)
  — do not re-scout the same title on the next fire. TIDAL RUSH is free now
  (#10755 shipped) but rounds 12–18 toured it thoroughly; the warden's kick
  names the pick if the ladder is empty again.

## Open questions for Jon

- (none filed — the issue was squarely a render-only fix with its own law;
  the #10457 disposition is evidence, not a question, and lives on #9575.)
- Folded from lane e's wrap (parked 14:17:35Z, read at wrap): none filed
  there either — nothing evaporated between lanes.

## Handoff notes for the next lane d

- TIDAL RUSH's phone-landscape chrome is now audited by
  `npm run tidalphonecheck` (advisory) — reuse its rect-sweep idiom for any
  future chrome collision. The check drives the race through the UNTRUSTED
  `__tidalTest` hook on purpose: a trusted keydown hides the pad and drops
  padLift to 0, destroying the collision geometry it is meant to test.
- couch-split-on-short-viewport is a documented degenerate case (check
  header): the trusted C key hides the pad; out of scope, on purpose.
- The #10457 leg is fully handed off on #9575 — a free NON-c lane can
  execute the rebase → re-record → fire path; the cached 23:17Z REJECT at
  82cb413 is not final, but the evidence it rests on is pruned, so
  re-recording is the only path. #10457 must NOT merge over the contest.
- #10767 (BUILT phantom in parseGaps) merged this session as #10771
  (b7e0caa) — weakestStage / idle-kick counts are honest again. #10768
  (GALAGA polish pass) stands as filed; this session touched neither.
- Leftover: `/Users/jon/Dev/forge-worktrees/retrogames-forge-tidal-airhint`
  is deregistered (`git worktree list` no longer shows it) but its directory
  survives — `rm -rf` was harness-permission-blocked at wrap. Clean, no
  branch, node_modules/dist only; the warden or any lane can delete it.
- This session's worktree was removed by forge-merge's cleanup (lane
  re-detach at origin/main); the session moved to the main checkout for
  the wrap.
- Dev server ran on :5182; stopped at wrap with `scripts/devstop.sh`.

DEPTH: lane=d work=#10755 peak=217004 compactions=1
