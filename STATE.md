# forge lane a — 2026-12-24 session wrap (14:28Z start, 3h box; slot a)

## Shipped this session

- **EMBERWOOD: scout round 30 (#10784 → PR #10825, merged 7141fb9). found: 0.**
  Played as a player on desktop (1280x720, real keys: shop open/refusal/B-close,
  warp swallow, d1-e0 chest→key→door, BOMB + locked-door refusals, death→revive,
  Maw closed-maw clank + contact damage, '?' pause) and both phone viewports
  (390x844 portrait DOM-probed: real CDP tap-to-start, stick walk, A slash arc,
  B-chip refusal; 844x390 landscape free glass; shots judged vs docs/ART.md —
  diorama style intact, #9183 letterbox) — 0 pageerrors on every leg. The A leg
  proved end to end on real keys, and the d1-e1 clean room proved its combat:
  husk down in 3 west-seat slashes with hp intact (round 29's gaze-freeze law is
  player-executable) and both bats down on the freeze double-read (two `foes()`
  reads ~90 ms apart, identical = frozen). Ruled out by play + code: the husk's
  back exists, the bat freeze window is killable on try 1, doors need a
  press-into-the-door first, chests are solid (approach from below), the d1-e1
  plate puzzle is a three-stage push (row 6 walled at cols 7-8: down, right,
  up onto plate (11,6)), `goto` respawns every foe at full hp, and the ember
  economy is structurally real (~6-7 min of competent play affords BOMBS x4 at
  30). No player-visible gap survived — found: 0, no invented work. Docs-only.

- **R-TYPE: scout round 30 (#10773 → PR #10775, merged d881359). found: 0.**
  Picker rotation, played as a player on four legs (organic desktop run, the
  Phase-1 dreadnought staged and flown, both phone legs). Ruled out the
  ROTATE-YOUR-PHONE card over a live run (#8732) and the portrait black band
  (#9183 fit law). Docs-only.

## What's playable now

- No game code changed this session; both rounds are scout records. EMBERWOOD's
  playable state is unchanged from main: act one through the Maw, act two on the
  ember card, phone pads on both orientations.

## Next queued

- **EMBERWOOD scout round 31** (warden picker): the round-30 README section
  carries the driver lessons. The one open engineering item is driver-side, not
  a game gap: the d1-e1 block push needs closed-loop telemetry — `simState` /
  `__emberwoodTest` expose no block position and open-loop holds overshoot (the
  block advances one tile per 8-tick cool while the hero presses). A small
  DEV-hook `blocks` getter (or incremental holds with re-seat checks) unblocks
  the B leg (block→plate→switch door→d1-e2), C leg (d1-e2 chests→key door→
  d1-e3) and D leg (Maw sword-only kill; mechanics verified, never automation-
  proven). Combat seat laws and the freeze double-read are proven and recorded.

## Open questions

- None. No open `question` issues, no `waiting-jon` blockers for this lane.

DEPTH: lane=a work=#10784 peak=81984 compactions=10