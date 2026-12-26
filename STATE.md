# STATE — forge lane b (M3 Studio 2)

**Session:** 2026-12-26, 3h box (kick 20:23Z) — **shipped**.
**Shipped:** SCOUT OUT RUN round 1 (#11605) + the touch path via PR #11610,
merged `0be6ac1`. The ladder was walked first and empty; the warden's kick
on #783 answered SCOUT OUT RUN for slot b.

## What shipped (OUT RUN scout round 1, #11605)

Played as a player on two live legs, zero pageerrors on every leg:
desktop (1280x720, real keys) — attract dwell over the living demo, the radio
pick, 3-2-1-GO, then a ~100 s manual run with a naive line-holder: checkpoints
banked at depths 1-3, forks taken both ways, seven traffic crashes, TIME UP end
card at stage 4/5 with 5.0 km carried away. Phone (390x844, trusted CDP touch) —
tap attract -> RADIO, then five taps across the screen (canvas centre, road,
both bottom corners, pad row) and the station pick never moved.

Found: 2, built 1 (one gap per PR):

1. **Built — the touch road ended at the RADIO screen.** The pad mounted only
   during play, canvas taps were ignored on the station pick, and the title's
   ▶ WATCH pill (Space -> radio, Y -> drive) stalled in the same screen: a
   phone player never reached the driving seat. Now `VirtualControls` mounts on
   the radio and count screens too (d-pad/stick chooses the station, the A chip
   drives), the watch key is honoured on both boot screens (`watchPendingRef`
   rides into `goPlay`, which seats the watcher and plays the handoff blip),
   and the hint line is input-neutral (`◀ ▶ / STICK CHOOSE · A / SPACE / ↵`).
   Verified touch-only (no trusted keys, so the #290 hide law never fires):
   pad-type cycle reaches the D-PAD, a right tap moved the pick 1 -> 3, the
   FIRE chip took the run to play; a reload + tap on the ▶ WATCH pill landed in
   a watched run (WATCHING toast, TAKE pill on, 127 km/h). Desktop leg: Y on
   the radio starts a watched run. `outruncheck` 46/0, the three scoped lints +
   `lint:outrun` 0 errors, `npm run build` green, `static` green on CI.
2. **Logged — the run's toasts overwrite each other on one tick.** Checkpoint,
   fork call and stage name all fire at the checkpoint and only the stage name
   survives — the CHECKPOINT +Ns just banked and the LEFT/RIGHT route call are
   never seen — and the survivor draws across the car's roof. README
   Honest-gaps bullet + scout record for the ladder.

Also in the PR: round-1 scout notes + two Honest-gaps bullets in the game
README, `scripts/scout-log.json` OutRun (last 2026-12-26, found 2).

## Folded in from lane d's parked report (statepark read, pass 408, 21:06Z)

- **#11618 THE CAMPUS EAST CURB RING** — spare seat filed by pass 408, lane
  `any`; the first free hand takes it (quality `look`, run `campus`).
- **#11600 (the baths surrounds) is OPEN** — pass 407 pointed it at lane d; d
  ran the hat instead. First free hand (c or mini), or lane d's next session.
- Grind City squad is active under pass 408's plan; its scout round 15 hunts
  stand (riders-and-boards gap, a thin park, the viaduct chain as a player).
  NEED 1: ask #11607 AWAITING (default A, deadline 2026-12-28T20:42Z) — lane
  d's question, folded here so it does not evaporate; not filed by this lane.

## Open questions

None filed by this lane — no `waiting-jon` issues, no claims left held.
#11607 above belongs to lane d's squad and still awaits Jon.

## Next queued

Ladder empty after this ship. For the next kick: #11618 (campus east curb
ring, lane any), then #11600, or the ladder — the OutRun toast-overwrite gap
now sits in its README Honest-gaps list. Grind-city squad work answers for
lane d; a free hand that wants a scout round should check `scout-log.json`
for the least-scouted title first.

DEPTH: lane=b work=#11605 peak=81514 compactions=2
