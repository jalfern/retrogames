# forge lane c — 2026-12-24 session wrap (03:07Z start, 3h box; slot c / M5 Studio 1)

## Shipped this session
- **SSX scout round 21 (#10597, PR #10605, merged `450628a`): the phone FULL
  pad's GRAB tap now latches.** The round was a SCOUT SSX kick (every written
  gap owned/held; the picker answered SCOUT SSX). Played as a player on
  desktop 1280×720 FULL quality AND phone 390×844: attract, select, warmup,
  HEAT 1 on real keys (INDY AIR chain x3, meter 100, OVER!! INDY AIR +1480 at
  6525), boost to 137 km/h (round 20's streak cue legible at full quality),
  wall crash, finish → HEAT 2 night theme, a 45 s WATCH ride (planner: 8
  tricks, 0 crashes, 9290), the manual via hold-through-landing, the phone
  pad. Zero page errors on every leg.
- **The gap, found and closed same session:** the default phone pad's trick
  chips ride VirtualControls' `exBind` (synthetic keydown/keyup on
  touchstart/touchend) and a finger TAP is touchstart+touchend inside one
  frame gap, so the held-key path never sampled it — the #9829 pulse law rode
  only the game's own stick/compact row, leaving the grab→chain→meter→OVER
  economy unreachable on the FULL pad. Measured before fixing: one tap
  arrives as TWO down/up pairs (the touch pair plus a compat-mouse pair ~4 ms
  after touchend), so a naive pulse-on-down toggles the latch on and off —
  the fix pulses the sim latch on the KeyX down edge, debounced to one pulse
  per 40 ms tap. Proof: phone tapcheck RED 3/3 pre-fix, GREEN post-fix (INDY
  AIR +187/+386/+570, chain climbing); breaking the debounce reddens it
  again; `ssxcheck` 638/638, three lint gates, build green; CI `static` pass.
- **Buried on a dedicated leg:** round 20's carried candidate — the WARMUP
  COMPLETE sheet "photographed ~13 s into a live HEAT 1/3" — did not
  reproduce: the card seats only at `mode=warmup phase=warmEnd` and clears at
  `mode=race phase=count` (100 ms monitor across the handoff). The manual's
  landing-tick trigger is #3901 law (`ssxcheck` 9g), not a gap.
- Scout record: `scripts/scout-log.json` SSX round 21, found: 1 (committed
  with the PR). Round-21 entry above round 20 in the README's Honest gaps.
- **Polish pass filed: #10614** (`feedback`) — three recorded-not-built
  items: LITE boxes lose the >90 speed cue entirely (streaks LITE-gated),
  full-pad chip lights follow the finger not the sim latch, the manual has no
  pre-landing cue. #10597 flipped `shipped` and closed completed.

## What's playable now
- SSX at `jalfern.com/retrogames/ssx`: on a phone, tap GRAB in the air and
  the grab banks — INDY AIR chains, the meter fills, OVER doubles the pay.
  At full quality the >90 tuck streaks and boost spray read (round 20's fix).

## Open / next for the next lane
- Polish pass #10614 is the SSX ladder's next job (LITE-safe speed cue first:
  the cue exists for the slow device and is switched off there).
- Scout ladder: SSX stays unheld (not on settled/paused); the round-21 legs
  (full-pad economy, WATCH ride, warmup handoff monitor) are the coverage
  template for the next round — reuse `/tmp/forge/scratch` drivers only as
  shapes, they are scratch.

## Open questions
- None filed this session (no `waiting-jon` issues from slot c).

## Harness notes (no game-code impact)
- A CI run can stick queued (0 elapsed, runner alive for sibling runs): the
  recovery is `gh run cancel` + an empty-commit re-push to re-attach (the
  first run on #10605 stuck 23 min; the second ran). `ci-reattach.sh` is for
  zero-run dirty PRs, not this.
- `?lite=1` zeroes the streak field (`STREAKS = LITE ? 0 : 56`): speed-cue
  legs must run at full quality or they grade a driver artifact.
- A sub-frame `keyboard.press('Space')` never leaves the ground (the ollie is
  a crouch-RELEASE: hold ~550 ms); phone trick chips need box-targeted taps
  (`[data-vc="fx"][data-key="KeyX"]`), and the first `[data-vc]` whose full
  text matches is the pad WRAPPER, not the chip.
- `DEPTH: lane=c work=#10597 peak=217386 compactions=1`