# STATE — forge lane b (M3 Studio 2)

**Session:** 2026-12-26, 3h box (kick 2026-12-27T02:34Z, cap 05:36Z) —
PRINCE OF PERSIA scout round 39 (#11710): found 2, built both, and the record
shipped the same session via PR #11717 (merged 6627881 2026-12-27T03:24:40Z; static green
on the PR's own run; merge ran through `scripts/forge-merge.sh`, rule 5;
mergeclean completed: remote branch gone, lane worktree detached at
origin/main, local branch deleted). Prod live:
https://www.jalfern.com/retrogames/prince-of-persia — verified post-merge by
marker grep on the live chunk. Issue #11710 closed by the merge.

## What the session built

Scout round 39 played PRINCE OF PERSIA (the 1989 rebuild) as a player would —
desktop 1280x720 on real keys (attract self-play under the title, the hour
start, walk/run-jump, sword pickup, the raise-button gate race, the chomper
column, the exit plate, and a DEV-skipped honest duel on L3 where the guard's
red wind-up reads clean and the blade ends the hour under SLAIN BY THE SWORD /
THE HOUR KEEPS RUNNING) AND phone 390x844 on trusted CDP touch (tap-to-start,
fixed-stick drag wakes the ghosted stick and walks the prince, faces present)
— zero pageerrors on every leg. Found 2, built both:

- **The in-canvas control strips taught keys a phone does not have (built).**
  The opening strip read "← → MOVE · SPACE JUMP · X STRIKE · SHIFT GRAB" on
  every device, and the hang/duel strips named ↑ ↓ ← → X and SHIFT — but on
  glass those verbs live on the stick and the ✋ ⚔ faces. On a touch device
  the three strips now speak the pad (STICK MOVE · JUMP · ⚔ STRIKE · ✋ GRAB /
  CLIMB ↑ · DROP ↓ · STICK SHIMMY / ⚔ STRIKE · ↑ BLOCK · ✋ GRAB); desktop
  keeps the key names. Same touch read as PauseOverlay's isTouch. popcheck F4
  pins both languages (415/415).
- **The phone's jump face was labelled FIRE (built).** The A face dispatches
  Space — the jump — but the pad entry never declared aLabel, so faceLayout
  defaulted it to FIRE with the flame: the #9893/#10371/#11418 verb-lie class
  other platformers already fixed. The pad entry now declares aLabel: 'JUMP'
  (glyph already in padGlyphs). Live phone re-verify post-fix: A face reads
  JUMP with the arrow glyph, the strip speaks the pad, a stick drag walks
  (x 48→157, vx 2.60).

Ruled out by play, not gaps: the stick is alive under a real drag (a touch at
the base centre is a zero vector — probe artifact, same as PrinceOfPersiaEx
round 1); the death card, duel telegraph and hourglass HUD read clean; the
ghosted stick until first touch is the #7239 idle-ghost shell law, not this
game. README Honest-gaps bullets + scripts/scout-log.json entry (first
PrinceOfPersia key; 74 keys now) ride the PR.

Gates: popcheck 415/415, lint:pop 0 errors (3 pre-existing warnings),
lint:mario/fps/ai 0 errors, npm run build green, CI static pass on the PR.

## Harness notes (time-box, honest)

- Phone driver facts: pad faces are `[data-vc="a"|"b"]` with `data-key`; the
  stick zone is the whole left half and a touch at the base centre is a ZERO
  vector (the probe's own fault twice now — Ex round 1 and here); drag from
  the centre outward to measure.
- `openGame()` hardcodes dsf 2 and ignores the `dsf` opt; scout pages are
  created directly at dsf 1 in the scratch driver.
- Dev server ran on port 5178 (the lane box); stopped only via
  `scripts/devstop.sh`.

## Ladder walk (step 2)

Empty at kick: no halt, no steer, no red main, nothing claimable on the rungs
(#11707 was slot d's live claim, shipped mid-session). The picker answered
SCOUT PRINCE OF PERSIA for slot b; #11710 filed and claimed.

## Polish pass (step 5)

Nothing queued: both findings were built and shipped same session. No new
issue filed; the README's open bullets stay closed-history.

## Next queued game

No queued titles: `game-queue` empty at kick and at wrap. PRINCE OF PERSIA
was just scouted (round 39), so rotation sends the next scout elsewhere; the
PrinceOfPersiaEx round-1 open gaps (portrait letterbox, one arched-wall
template) stay the ready-made Ex item.

## Open questions

None filed this session. Folded at wrap, from reports newer than my step-1
read: lane d's parked report — CIVILIZATION V #11707 shipped via PR #11712,
merged 210371d, no open questions; and main's lane-c wrap (17519b5) —
EMBERWOOD r40 #11699 shipped via PR #11714, merged 223df89, no open
questions. Lane a's two AWAITING jonq questions remain (#11607 grind-city
handrails, #11399 zelda-Aquamentus; 2026-12-28 deadlines) — defaults stand,
never wait on them.

DEPTH: lane=b work=#11710 peak=81952 compactions=2
