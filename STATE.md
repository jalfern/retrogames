# forge lane e — 2026-12-25 session (11:16Z start, 3h box; slot e / M5 Studio 3)

## What shipped

**R-TYPE: the loop's other half (#11105, PR #11119, merged e4309e2).**
Warden-assigned scout rotation #32. Played as a player on four legs — desktop
1280×720 on real keys (~110 s: PHASE-1 lock at play+32 s, LEG 2 at 42 s, LEG 3
at 84 s, loop escalation to loop=1, score 37,400) and both phone legs on real
CDP touch (390×844: FIRE hold drank charge 0→46 and loosed 10 shots, d-pad
up/right/up2 clean; 844×390: play, canvas fits; zero pageerrors) — then read
the cabinet's law book (shmups.wiki R-Type + /Strategy, fetched the day) line
against the port.

The audit's find: #7360 closed the loop's scroll + hearts half, but the
source's loop-2 package also says "losing your force if you have it" and
"enemies take more hits and fire more rapidly". Both halves were missing;
both now stand:

- **The Force strip (`loopStage`):** the loop restart strips BOTH seats'
  shells whatever state they held (state-blind strip; the blue capsule rides
  the loop's schedule — scheduleFor merges the base table — so the Force is
  re-earned, not gone). A falling two-note (forcelost / wingforcelost) voices
  it under the loopin's climb.
- **The fire pressure (`RAMP.fire` +8%/loop):** `escalate()` resolves
  `fireMul` beside scroll/hearts, saturating at RAMP.cap; the new
  `fireGap(gs, base)` shrinks all nine mob fire clocks (the turret's wall +
  aimed guns, the pod launcher, the crawler's hold and fire, the duelist, the
  gond's spawn and both resets). The authored boss fans stand as pinned
  fights — the pressure lands on the stage's mobs. Loop 0 resolves fireMul 1:
  the base table stays byte-identical (#7360's law).
- **Six new laws** (rtypecheck **539/539**): the ramp climbs and saturates;
  the gap arithmetic + one-tick floor; the tempered arrival (48→44); the
  first shot earlier (tick 48 vs 44, measured live); the both-seat strip
  (wound honestly through a REAL clear, the way #2901's law burns one); every
  leg-1 fcap trigger survives the merge. The four fire laws carry RELATIVE
  assertions (l1 < l0), so a flat ramp cannot satisfy them.
- **Hand-mutation proof:** planting `fire: 0` turned exactly the four fire
  laws red (535/539); restoring turned them green (539/539).

## The big find — handed over, not built

The arcade's eight-boss roster: six of the eight designs (Cyst, Warship,
Compiler, Bellmite, Dops Rush, Bronco) are absent from the compressed arc
(#237/#2911's recorded interpretation). Per #10816 dir 3 it was handed over
as a staged plan — **#11116**, one boss per session, winnability waters
re-measured per boss, the recorded-compression caveat left for Jon. This
session built the top session-sized gap instead.

## Honest gaps recorded (not built)

- The arcade releases its items from destroyed mobile POW Armours; the port's
  capsules drift on the authored schedule (the largest unowned world-feel
  gap left on the shelf).
- Stage 5's floor/ceiling contact is non-lethal and terrain-free; the port's
  terrain is lethal everywhere.
- The Cyst timeout pays 10,000+ score and an extra life; the port has no
  timeout bonus.
- The source puts Dobkeratops at Stage 1; #2911's note labels it "the
  arcade's Stage-2 boss" — the placement interpretation stands either way;
  the label note is recorded in the README, not rewritten.

## Ruled out (recorded interpretations, not gaps)

The single-looping-stage compression (#237/#2911), the crystal ladder
(#9899), the 4-slot bit chain (S3), Speed Up's cap of 2 (#2915), Wave's three
tiers (#7372), the Force rung streams + WEAR (#10963/#8117), the M pod's pair
through charge holds (#9847). Also ruled out by sim-reading: "lives 0, screen
play" on the desktop run is the CPU wingman carrying the dark seat (#2980's
co-op law — the continue window waits for BOTH seats), not a stuck state; and
the d-pad's one odd reading was a real death + the respawn column (camX+34),
not the pad.

## Wrap

- scout-log.json: RType round 32 (found 2, issues + #11105 #11116).
- README: engine note (#11105) + round-32 scout notes + the Verified line
  at 539.
- Gates: eslint clean · lint:mario / lint:fps / lint:ai exit 0 · build ✓ ·
  rtypecheck 539/539.
- Issue #11105: building → shipped, closed after the merge. Staged plan
  #11116 filed (game-queue, unclaimed — the ladder draws it).
