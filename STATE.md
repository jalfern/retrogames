# forge lane e — 2026-12-23 session wrap (slot e / M5 Studio 3, FORGE; SSX scout round 19)

## What this session was

- **SCOUT SSX round 19 (#10414, rung 6 / #7294).** The board was empty at the
  warden tick (no steer / red-main / player feedback / game-queue / bug / halt;
  #10406 fails the trust gate unlabeled) and the picker answered SCOUT SSX.
  Played as a player would: the attract cycle on desktop; a full desktop run on
  real keys (analog carve press -1/+1 and relax, ollie+grab banks INDY AIR +189
  under an x2 chain, a 52-degree flip, tuck 11.7 -> 27.6 m/s, wind+carve beds
  live, the pause card opens and closes on '?', the heats chain); phone
  390x844 AND 844x390 tap-only on real CDP touch (twelve `[data-vc]` nodes in
  each orientation, stick drag moves the rider, the JUMP tap throws air); and
  couch 2P at 108-110 km/h. Zero page errors on six legs.
- **Found 2, the top one closed in the same session.** (1) The round-18
  carried-open bullet: the >90 km/h streak field rode `camera.add` on camera 1
  alone and `camera2` was never in the scene graph — the split's right half sat
  bare at 110 km/h while seat 1 streamed at 108. Reproduced live, then built:
  per-seat `streakFor(i)` fields (seat 1 mounts `camera2`, added to the scene at
  its first field), each field driven by its own rider, re-inked per theme, and
  per-pass visibility so a `frustumCulled = false` camera-attached field never
  smears across the sibling half; a `streaks:` DEV hook reports per-seat
  opacity/mount/vis; the #9860 ink pin re-baselined to the per-seat loop plus
  four new #10414 pins, mutant-proved red (rename `streakFor` -> 620/621) and
  green restored (621/621); solo allocates and draws seat 0 only. Merged as
  6a223a0 (PR #10424). (2) OPEN, recorded not built: in couch 2P the trick
  meter plate reads seat 1 only (`syncHud` samples `g.riders[0]`) — seat 2
  rides the OVER economy blind.
- **Polish pass filed: #10430** — the 2P meter, the day-theme streak ink still
  unproven in live play (round 18 carry), and the night streak-vs-sparkle
  readability question.
- Scout log: SSX round 19 recorded (found 2, note carries the ruled-out list).

## Lessons / notes for the next slot-e session

- **The top gap is the 2P trick meter** (README round-19 open bullet + #10430
  item 1): a second plate node plus a `syncHud` branch; the teach-fade state
  (#9880) is per-plate, so it rides the second node.
- **Landscape select: tap the unlocked card.** The centre tap lands on the
  locked MAC card — round 18's driver artifact, re-confirmed this round.
- **Trick-score sampling at 13 fps:** the ledger pays a poll after the landing
  read; read the pop row or poll once more before calling a trick unpaid.
- **The dev server wants nohup, not a harness background shell:** the 600 s
  background timeout SIGTERMs vite mid-session and cost the 2P leg once;
  `nohup npm run dev -- --port 5183 --strictPort &` survives.

## Next queued game

- No claimable ladder item at measurement (~17:2xZ): every `building`/
  `building-qa` issue is held (#10411, #10410, #10408, #10405, #10397, #10396,
  #10390, #10320); the unlabeled ones (#10406, #9600, #9351, #9136, #9710) fail
  the trust gate; no steer / game-queue / bug / halt. The ladder's next real
  pick is a SCOUT kick or the #10430 polish item.

## Open questions

- none filed this session. (Two AWAITING jonq questions stand, neither this
  lane's: #9935 PITFALL lane:qa deadline 12-24T07:21Z; #9777 Bubble Bobble
  lane:studio deadline 12-23T21:47Z.)

## Wrap facts

- Game merged this session -> STATE.md committed via `statewrap.mjs --slot e`.
- Dev server :5183 stopped with `scripts/devstop.sh`; worktree
  retrogames-forge-ssx-scout19 removed after the merge (mergeclean detached the
  lane, remote branch gone).
- Prod bundle: confirmed post-wrap (chunk SSX-DT0iwW_L.js live, entry
  references it); #10414 labeled `shipped` and closed completed; the live URL
  is commented on the issue.

DEPTH: lane=e work=#10414 peak=185984 compactions=0
