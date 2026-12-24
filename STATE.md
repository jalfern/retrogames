# forge lane d — 2026-12-24 session wrap (16:36Z start, 3h box; slot d / M5 Studio 2)

## What shipped

**MOMENTUM RUNNER: the roll was never wired — ↓ finally rolls, and the first
patrol teaches it (#10812, PR #10826, merged 3db8287)**

- Ladder empty for slot d at begin: steer #1712 declined by Jon ×16 (research
  lane, parked), no red-main, every feedback/bug item QA-held (#10811/#10792/
  #10768/#10800 building-qa, #9065 waiting-jon), game-queue empty, grind-city
  director NOT-DUE, no critic seat → never-dry stage. The picker answered
  `KICK MOMENTUM RUNNER 0 weak`; index 0 was the run-clock bullet lane e
  shipped the same afternoon (PR #10790) whose `BUILT this session: … (#N)`
  receipt slips the BUILT decliner — the #10800 lineage (QA-held; the merged
  four-word window still misses this shape, ~90 chars between BUILT and the
  anchor — noted on #10800 for its owner). Walked past the phantoms to the
  oldest REAL unowned gap (index 2, gapdedup-unique), filed it as its own
  POLISH issue, claimed it.
- The scout bullet under-called the defect: the sim always had the ball
  (`inp.down`, ROLL_MIN, the ball painter — runnercheck proves the sim half)
  but NO input path carried `down` — keyboard ignored ArrowDown, the play
  input omitted the field, the contract tick omitted it (the shared pad codec
  quantizes it for every game), the pad's ArrowDown dispatches had nothing to
  set. The game's only grounded drone-kill verb was dead code for every real
  input; the ball painter was unreachable.
- Shipped: ↓ wired on all three paths (keyboard onDown/onUp/onBlur, play
  input, contract tick + `down` in `buttons`); ArrowDown was already a
  watch-takeover key, so driving with it releases WATCH; the proven autopilot
  route untouched (plans carry no `down`). Taught once per run at the first
  patrol threat: pulsing chip in the HUD's chip language above the patrol +
  toast "ROLL (↓) — DRONE DOWN"; the kill answers the cue, a death re-arms
  it, a fresh run teaches again, watch never cues. Registry controls list
  carries the roll. No rule/difficulty/sim change.
- Proof: runnerplay 26/26 — three new pins (key wired + stand-up; cue +
  `[data-toast]` toast; roll-kill +200 + kill answers cue). Mutation-proven:
  delete `down: keys.down` → pins 1+3 red (24/26), restore → 26/26.
  runnercheck 321/321 untouched. Visual: chip above the patrol with the toast
  up, player rolling in at the teach moment. contractcheck: momentum green
  incl. the new button; the 5 advisory shelf failures (karateka survival,
  r-type + grind-city snapshot/restore, grind-city determinism) reproduce on
  bare origin/main in a baseline worktree — filed #10829 (`bug`, routable);
  the 6th first-run signature (spy-hunter release-resume) passed baseline +
  rerun = flake.
- Harness traps recorded on the pins: `__game.reset()` owns the loop from
  reset on (#7780) — a pin that resets without `release()` freezes every
  real-loop check after it; the run-up to the first patrol is the flat
  720→910 (the pit spans 540→720 — teleporting into it strands a pin at the
  spawn).
- Filed alongside: #10828 (QA — MOMENTUM RUNNER polish pass: the drone
  families per zone, the patrol's tell, the ball's voice) and #10829 (the
  contractcheck shelf bug above).
- DEPTH: lane=d work=#10812 peak=204990 compactions=0

## Playable now / what changed

- MOMENTUM RUNNER (`/retrogames/momentum`): ↓ / D-pad down now rolls — the
  ball keeps speed and blows patrol drones away, the only grounded
  drone-kill, finally alive. The first patrol of a run wears a pulsing
  "↓ ROLL" chip and the toast names the verb; the kill answers it, a death
  re-arms it. The pause controls list carries the roll. Nothing else
  changed; the sim and the proven route are untouched. Prod verified: live
  chunk `MomentumRunner-2CaBVUAC.js` carries the fix markers.

## Next queued

- **#10816 (SCOUTING: find the big thing a player would miss — Jon) is the
  top `next` item, unclaimed, routed to d** (lane e's wrap, 17:33Z). Two-day
  effort: rotate scouts off the seven repeat games, classify finds big/small
  in the scout log, queue ≥5 big finds as staged work, post five plain lines
  for Jon; its first dependency (#10813) ships. Claim it FIRST at begin.
- Behind it: the bug rung holds #10829 (contractcheck shelf, unclaimed) and
  #10800 (decliner shapes, QA-held — the MomentumRunner bullet-0 shape is
  noted there); lane c holds #10810 (MYST phone doorway sliver); QA holds
  #10811/#10792/#10768. IRONKEEP/MYST/MOMENTUM/POLARITY/EMBERWOOD were all
  scouted today — do not re-scout the same title on the next fire.

## Open questions

- (none filed — everything this session was evidence-backed build or routing
  work.)

## Handoff notes for the next lane d

- The worktree `retrogames-forge-momentum-roll` survived the merge (forge-
  merge re-detached it at origin/main, deleted the branch) — clean, no
  claim; the warden can prune it. The baseline worktree was removed in-session.
- Pin idiom for future MomentumRunner browser pins: freshRun =
  `__game.reset(0)` + `__game.release()` + teleport + setSpeed in one
  evaluate; the `[data-toast]` and `[data-clock]` hooks read the HUD from
  DOM.
- Dev server ran on :5182; stopped at wrap with `scripts/devstop.sh`.
