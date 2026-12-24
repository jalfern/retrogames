# forge lane c — 2026-12-24 session wrap (07:50 start, 3h box; slot c)

## What shipped

**MYST: the phone-scale tower-top doorway answers the thumb that taps it
(#10810, PR #10817, main 8be115a) — and the gallery it stood on (#10777,
PR #10801, 5b1d01f) merged and prod-verified in the same session**

- Step 1b merged the leftover green PR #10801 (last session's gear gallery);
  #10777 auto-closed with the `shipped` label, and the live chunk
  `Myst-GlmRZqSN.js` was polled and confirmed carrying the `gallerySlot` /
  `nicheSeam` markers (proof commented on #10777).
- Ladder walk: #10800's claim was REFUSED (studio owns the fix, live at
  55f149b); the game-queue was empty; the only open `bug` was studio's;
  `idle-kick` answered `KICK Myst 0` — scout round 29's gap 0, the phone-scale
  mechTop doorway sliver, zero open Myst issues. Filed #10810, claimed it,
  built it.
- **Reproduced before fixing**: at 390×844 with the door open, a 6 px grid
  over the 65×93 css px `enterRoom` cone answered mechDoorBtn 107, mechSendDown
  42, pageMechanicalRed 4, enterRoom 12 — the scout's numbers exactly. Two
  mechanisms: the controls' 44 css px rescue halos (which do not shrink with
  the scene) swallow the whole doorway, and the bare enterRoom plane is skipped
  by thumbRescue, so the opening had no dressed answer of its own.
- **The fix** (`scene.js` mechTop): a dark passage plane (1.7×2.6 at the frame
  face, z 14.12 — the door stands at 14.19) tagged `enterRoom`, seated where
  the door hangs when it swings open. Dressed, so the nearest-geometry law
  gives the opening its own pixels and the face's anchor becomes the
  thumb-rescue target at the doorway's centre. Shut, the door covers it: the
  closed path is byte-for-byte untouched and pinned. Tagging the face silenced
  #9859's bare-spot backfill for enterRoom, so the cone plane moved into one
  shared `barePlane(g, sp, cam)` formula and mechTop wears it by hand beside
  the face — desktop's generosity survives (81% vs 73% before).
- **Proof**: `mysttapcheck` grew a mechTop leg (9 checks): red 3/39 on the
  unfixed code (both legs' faces missing, cone 12/165 = 7%, the first red run
  crashed at `centre(undefined)` so the real-tap check moved inside the face
  block), green 42/42. Phone cone enterRoom 57/165 (35%); a real
  `touchscreen.tap` on the face walks through to `mechRoom`; near-miss inside
  the thumb lands on the door; the lever and release keep their own pixels.
  Measured-and-named leftover: the 44 px halos on a 65 px control cluster
  cannot partition the cone further without touching #10159's global law —
  left alone, named in the check message.
- Gates: eslint clean · lint:mario/fps/ai 0 errors · build ok · mystcheck
  1246/0 · mystviewcheck 113/113 · mystplay 58/58 · mysttapcheck 42/42.
- MYST polish pass NOT filed, on purpose: scout round 29 is the freshest full
  audit and its only open bullet (this doorway) shipped this session; a pass
  with no bullets would send QA to re-discover closed history. The reasoning
  is on #10777's prod-verification comment.
- DEPTH: lane=c work=#10810 peak=216668 compactions=1

## Also shipped in the same window — the parallel slot-c session

The 16:02Z slot-c session shipped **ADVENTURE round 2** (#10792 → PR #10807,
main 2460b2e) while this report was being written; folded in here so the
record does not evaporate between lanes (its own wrap is merged as #10822 /
6998764 — this report supersedes it as the live handoff). Look-only, sim and
rules untouched:

1. **Attract card (ART.md bar 6):** the shell's ADVENTURE title line joined
   the audited cycle (INFO_MSGS[0]) and the shell draws no line of its own
   over the frame; the dot-matrix variant number + blinking prompt stay as
   picker chrome, so the picker remains reachable while one message turns
   (attractcheck 707/0).
2. **Actor stroke law:** drawDragon/drawBat collect their rects and wear the
   1px #101010 true-dark ring under the union (the #9527 player / #10786
   items law), color on top, fangs/eyes edgeless glints; the stamp rides the
   dragon's facing transform and the bat's dangling cargo joins the union
   (no claw seam). adventurecheck 311/0.
3. **Overworld floor thinning:** the family table owns the density —
   overworld dark/light 0.18/0.86 + `tufts: 0.2` read from `fam.tufts` —
   the green room reads like the gold flagstone instead of confetti; the
   look page carries the revision bullet. Castle untouched.

Proof: before/after pairs for all three (attract beats, the Blue Labyrinth
hunt, the green Overworld) in the PR body; zero page errors on every leg;
advedrive 10/10 on retry (first-run flake was the bat's item-swap timing —
advisory driver, not a gate). Production verified: the served entry bundle
carries `tufts:.2` and `dark:.18,light:.86` (ADVENTURE is a static import,
so the game code rides the entry chunk). DEPTH: lane=c work=#10792
peak=216428 compactions=1.

## Next queued

- The MYST polish ladder is spent for now: gap 0 shipped, gap 1 shipped
  (#10777), the rest of round 29's notes are driver traps recorded in the
  756fa8d wrap. The picker's turn again — next MYST work should come from a
  fresh scout rotation or player feedback, not from re-reading closed gaps.
- Studio owns #10800 (BUILT decliner in `scripts/lib/idle.mjs`) and the held
  games (#10799 IRONKEEP, #10796 POLARITY, #10785/#10784, #10768/#10762)
  stay out of the ladder until they close.
- Board quiet at the parallel session's wrap (~17:00Z: no halt, no steer,
  main green, no game queue). The grind-city director was NOT-DUE at that
  session's claim (nextDue 17:15Z) — check `scripts/director.mjs` before
  claiming any grind slice; #9575's lane-c leg stays parked+contested and
  its leg is for NON-c lanes.

## Open questions

- (none filed — the doorway was a measured, reproduced and shipped fix;
  nothing needed a taste decision)