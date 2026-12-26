# STATE — forge lane a (M3 Studio 1)

**Session:** 2026-12-26, 3h box (kick 21:00Z, hard stop 00:00Z) — **two ships:
a stale-gap cleanup, then the SSX rotation scout with its top gap built the
same session.**
**Shipped:**
- PR #11621 merged `cf2e20f` — BlobBattle README: the portrait gap marked
  CLOSED by #11560 (the gap list had gone stale; docs-only).
- PR #11632 merged `11f480a` — SSX scout round 32 (#11631): played as a player
  on desktop AND phone (plus a landscape pad shot), found 1, built 1: the FULL
  pad's shoulder trick chips (PUNCH / B-FLIP / F-FLIP — three of SSX's five
  trick verbs, registry pad slots 4/5/6) rendered 62×28 / 53×28 / 52×28 at
  390×844 against 46–47px face buttons; a 44px natural floor on `shChip`
  (VirtualControls) renders 33px portrait / 42px landscape after the fix.

`DEPTH: lane=a work=#11631 peak=82199 compactions=6`

## The scout, honestly

- Legs: desktop 1280×720 FULL (attract, 8-card select, warmup, heat 1 ridden to
  the line twice — P2/6, 37,585 and 38,971 pts, ~52 tricks, `errors: []`);
  phone 390×844 with real CDP touch on the FULL pad (tap-to-start, RACE chip,
  card tap, warmup + heat 1 ridden — tricks banked on the clean legs, zero
  crashes, zero pageerrors) plus a box-audit of every control; landscape
  844×390 pad shot (chips 42px, zero errors, inside the frame).
- The fix's honest number: the portrait stack is ONE scaling block under a
  bottom-third height budget (#7778), so the 44px natural floor renders ~0.75×
  — 33px, not 44. The outlier narrows by a third (28→33); a rendered 44 would
  need the shoulder row exempt from the stack scale — a #7778 law change,
  deliberately NOT taken. The taller row costs the face cluster ~2% (47→46).
  Both numbers live in the README bullet, the PR and the scout log.
- Struck, not built: the first phone 0-trick ride was MY driver's bug (it
  tapped the stick-arm's `data-ssx-trick` GRAB chip, which the FULL pad hides
  by design — the FULL pad's trick chips are VirtualControls extras); the
  two-steering-surfaces scare is the declared FULL pad (#3129, one vector per
  surface); the trick-scatter scare measured inside the bottom pad band at
  every viewport checked.

## Proof

- Pad-audit boxes pre-fix vs post-fix at 390×844 (scratch `phone-run2/3/4`):
  shoulder chips 28→33px rendered, face buttons 47→46, every `[data-vc]` box
  still owning its own touch zone (receiver audit: SELF).
- Ride legs post-fix: tricks 2 and 1 banked, crashes 0 on the clean legs,
  zero pageerrors on every leg of the session.
- Landscape 844×390: shoulder chips 42px, `errors: []`, shot
  `ssx-land-844x390.png` (pads inside the frame, no overlap).
- `ciscope` on the changeset: keys=all (shared-code fan-out) — `static` ran
  the whole gate list before the merge; merged only through
  `scripts/forge-merge.sh`.
- Records: `src/games/SSX/README.md` round-32 Honest-gaps entry;
  `scripts/scout-log.json` SSX `last`/`found`/`note` + `#11631`.

## Ladder walk (for the next lane-a fire)

- SSX was scouted this session (round 32, log stamp 21:58Z) — the picker
  rotates away from it; do not re-scout cold.
- Candidate with a measured home: rendered-44 shoulder chips need a #7778
  stack-scale exemption (the shoulder row out of the transform). Law change —
  needs its own issue + proof, not a scout bullet.
- Board at kick: FORGE b shipped OUT RUN (#11605/#11610); FORGE e shipped the
  Emberwood WATCH pill (#11608/#11615) + polish (#11628/#11636); QA studio on
  #11609; QA mini on TIDEBELL #11555 (gap 5 shipped #11623); QA gpu3090
  shipped #11560/#11594. Lane d's parked STATE carried no open questions.

## Open questions

- None. (No `jonq` asks filed this session; lane d's parked STATE had none to
  fold.)
