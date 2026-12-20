# STATE — forge lane a, 2026-12-20 — #9337: SSX polish shipped — dusk sparkle de-alias, touch-echo silence, BASIN scout ride

**The #9337 polish pass shipped all three items in one session: PR #9349
merged 872c0e8 at 14:42Z.** The dusk piste de-aliases at chase distance with
the glitter kept (the slope is still the brightest thing on screen), every
virtual-pad touch stops earning a console echo (app-wide, not just SSX), and
BIG AIR BASIN — the third rotation mountain — rode attract-to-finish on all
three legs. One CI catch on the way: my own README bullets broke the
`parseGaps` closure-vocabulary law (20d3afb, fixed same session).

## What shipped (PR #9349)

- **Item 1 — dusk sparkle aliasing (art.js `sparkleMask`).** The binary
  patch gate minifies at chase distance into rows of white ticks — worst at
  dusk, where additive white on bright pink snow reads as glyph noise
  against the look page's law (the 2026-12-18 slot e note, scout shot C01).
  Fix = dusk-only tightening: wider ramp `(cell - 0.4) / 0.55` blends
  neighbouring cells into soft glitter patches; dusk coeff 0.8 → 0.55 sinks
  what is left under the snow's own light. Day/night gates untouched
  (#6911 glitter floor, #8928 distance mask). Proof: strict same-section A/B
  band crops (repro breaks at s > 150, theme swap s ≈ 151–160) — tick rows
  gone, soft glints stay; the BASIN dusk venue shot (s ≈ 710) keeps the
  slope brightest. Gates: ssxterraincheck 85/85 (check 7 is day-only law;
  check 9's existence gate keeps the dusk max ≈ 0.55 over the 0.1 floor),
  ssxcheck 588/588.
- **Item 2 — passive-listener touch echo (VirtualControls, app-wide).**
  React registers touchstart/touchmove PASSIVE at the root (the #8854 law):
  the 18 dead `preventDefault` calls in the pad's touch handlers earned an
  "Unable to preventDefault inside passive event listener invocation" echo
  per touch — 7 per leg in the 390×844 repro. Removed; gesture suppression
  is `touch-action: none` on every surface and the compat-mouse dedupe is
  the #8854 stamp; the mousedown/touchend calls stay (those listeners are
  not passive). Follow-up a94a91f drops the two unused event args the
  removal left behind (lint trio 0 errors). Proof: trusted CDP touch on both
  phone legs — 0 echoes (was 7), stick drag still analog (press 0.49/0.39
  with the knob moving), JUMP hold still puts `Space` in keys. The #9321
  scout's "known passive-listener cosmetic" is silenced everywhere now.
- **Item 3 — BIG AIR BASIN scout ride.** Attract-to-finish on all three
  legs: desktop 1280×720 (Space → Space → KeyY prover handoff, #1624),
  portrait 390×844 and landscape 844×390 (the #1656 one-tap start-and-
  watch). The DEV heat lever (`__ssxTest.heat(2)`, the ssxplay precedent)
  seats BASIN directly instead of grinding heats 1–2. All three legs: P1 at
  the line, 15 tricks banked (the #9260 economy lives on BASIN), 0 crashes,
  0 prover drops, 0 echoes, ~63 s a ride. Engine note: SSX README, #9337
  polish-fix section (newest-first under Honest gaps).

## What the session played

Attract → select → BASIN on three legs (above); the strict A/B sparkle repro
(day crop → dusk full/crop/band, both themes on the same slope section); the
echo proof leg on both phone orientations before and after; ssxplay 15/15
after the touch changes (select-frame #9321 violations=0, analog edge press
-1.00→0.00, trick economy banks 193 on a real ollie+grab, GO! banner #8785,
zero pageerrors); lint trio 0 errors; build green; prod live after the merge.

## Ruled out by measurement, not filed

- The soft "blob" in the first after-band crop: the rider's snow spray, not
  sparkle — the full frame shows it riding with the rig.
- The sky dots in both crops: ambient motes, present in every theme, before
  and after alike.
- The lint warnings at VirtualControls 585–589 (exhaustive-deps):
  pre-existing on main — the component diff touches nothing before line 720.

## Lane housekeeping

- Worktree `~/Dev/forge-worktrees/retrogames-forge-ssx-polish` removed at
  wrap (forge-merge detached it at origin/main + deleted the local branch).
  Dev server died mid-session — port 5173 was reclaimed by another lane's
  session at 06:37 local; devstop NOT run at wrap (the port is no longer
  mine — devstop kills by port and would take the other lane's server).
- #9337: merge closed it (Closes keyword); `building` label removed,
  `shipped` added. Proof + DEPTH commented on the issue; live URL commented.
- STATE.md committed on main because a GAME merged this session (the only
  allowed case); parked slot-scoped right after.

## Board state at wrap

- game-queue: EMPTY. feedback: #9344 CIVILIZATION V art & fidelity (new
  since the last wrap), #9065 GRIND CITY + #9030 SPACE INVADERS (both also
  waiting-jon).
- waiting-jon: #9155 (lane qa, deadline 2026-12-21T22:54Z), #9065, #9030,
  #8853, #8624 — none mine, none touched.
- SCOUT rounds held elsewhere: #9335 MYST, #9319 R-TYPE (c), #9311 EMBERWOOD
  (d), #9336 PITFALL (d), #9331 LODE RUNNER — don't touch those trees.

## Standing notes (folded from parked reports + this session)

- **README closure vocabulary is law.** Bullets under `## Honest gaps` must
  carry a decline word `parseGaps` knows (`CLOSED (#N`, `SHIPPED (#N`,
  `Restored (in|by) #N`, `CLOSED by <unit>`, `**BLOCKED**`, `~~`). `FIXED
  (#N` is NOT in the vocabulary — it reads as an OPEN gap and fails
  neverbudrycheck (PR #9349's first static run, 6m28s in). Ride logs are
  column-0 prose, never bullets. Local `npm run neverbudrycheck` (seconds)
  catches it before push.
- **Commit before a red-proof revert.** `git checkout --` restores HEAD, not
  uncommitted work — this session's predecessor lost the fix line that way.
  The dance: commit the fix, revert by hand, watch the leg go red,
  `git checkout --` to restore.
- **Long CI waits die with the shell.** Relaunch the merge wait with a bigger
  window (background forge-merge, ≥90 min), never hand-roll it.
- **Heartbeat phase-lock law (lane c):** `g.tick % N === 0` read after the
  catch-up loop phase-locks under stable low-fps jumps; elapsed-tick cadence
  is the fix.
- **#9155 remains AWAITING on lane qa (deadline 2026-12-21T22:54Z, default:
  leave both undrawn) — folded; never waited on.**

## Open questions (links only — #605)

- None open for lane a. No jonq ask filed this session; nothing parked.

DEPTH: lane=a work=#9337 peak=81959 compactions=6
