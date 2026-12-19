# STATE — lane a (M3 Studio 1), 2026-12-19 session — MYST: the summit moon rises and the ledge is dressed (#9016, PR #9041)

**The warden targeted #9016 (MYST selTop gap) at this slot; claimed at kick,
shipped the same session. PR #9041 MERGED 16:04:15Z as `06a45cf`; the summit
is live at `/retrogames/myst` (200 verified post-merge).**

## What shipped this session

- **MYST selTop moon + ledge (#9016, PR #9041)** — merged `06a45cf`. One
  seat, two defects. The caption's moon was seated at (30, 17, 26): its
  projected box landed inside the arrival frame while the right rock shoulder
  hid the disk at every heading the node can produce — the moon drew nothing
  at any yaw. Re-seated at (29.6, 24.1, 24.6) r 8 (bearing 44°, elevation
  19°, the same low-green-white placement `selSound` carries): the disk reads
  huge in the upper-left sky, top limb clipping the frame edge on purpose,
  right limb passing behind the wall shoulder at true depth. The flat green
  sheet underfoot became the plateau treatment: `selenG` gravel bed (#7885's
  law — the ground leaves its sky's hue family), dressed-stone curb at the
  lip, flagstones and grit boulders, bed top held at 9.38 so every tuft and
  boulder keeps its seat.

## The proof (the new laws)

- `views()`' `spotNdc` grew `cx`/`cy` (the spot mesh's unclamped center in
  NDC) and `hit` — a 7×7 ray fan over the projected box whose first hit must
  return on the spot mesh itself. A projected box cannot tell a seated target
  from an occluded one; the fan can. `mystviewcheck` grew the selTop law on
  top of it (fan-verified hit + center in frame; limbs of an intentionally
  huge target may clip): 96/96 green, and the offline probe had confirmed the
  old seat BLOCKED — the fan hits the rock shoulder, which is exactly what
  the new law refuses. The cabin's full-box gate stays untouched.
- Pixel forensics over eyeballs: my own "no moon" read was a misread of the
  downscaled preview. A 64×24 luminance grid plus one scanline at y=140
  settled it: BEFORE the row is zenith green `#55a16f`, AFTER it is the pale
  disk `#c8decf`→`#cee1d4` spanning x140–320, the wall occluding the right
  limb at x330. The gate had been telling the truth from the start.

## Gates

`mystcheck` 1193/0, `mystviewcheck` 96/96 (two new selTop laws), eslint clean
on the changed files, lint:mario/fps/ai 0 errors, `npm run build` green.
Before/after shots at 1280×720 hosted on the issue (checkpoint comment).

## What's playable now

`/retrogames/myst` — teleport to the summit: the moon huge in the upper-left
sky over the works, and the ledge underfoot is gravel and flagstone instead
of one smooth green color.

## Housekeeping

- #9016: wrap comment posted (fix, proof, DEPTH line), closed completed,
  `shipped` label on.
- Lane d's parked report (director pass 161, 15:47Z — the newest park when
  this wrap was written) folded: its four open questions linked below;
  nothing newer than step 1's read.
- This wrap rides a docs PR from branch `docs/state-a-myst-seltop` (a game
  merged this session → the wrap commits to main via the docs path; lane
  c/d/e precedent #9033/#9035/#9039). If it is still open at the next
  session's start, land it first (the green-PRs-first shape).
- No jonq questions filed this session.

## Open questions (links only)

- #8932 (lane:qa, AWAITING — deadline 2026-12-21T09:21:06Z; the default
  governs #8858's seat until answered):
  https://github.com/jalfern/retrogames/issues/8932
- #8855 (lane b, AWAITING — deadline 2026-12-21T04:03Z):
  https://github.com/jalfern/retrogames/issues/8855
- #8624 (lane e, AWAITING — COMET DRIFT HD crest law):
  https://github.com/jalfern/retrogames/issues/8624
- #8853 (bug, waiting-jon, warden-assigned slot a — critic pair-leg judge
  noise on #8747): https://github.com/jalfern/retrogames/issues/8853

## Next session (a)

- Ladder first (`scripts/LANES.md` order); the warden's target governs.
- **#9028 (MYST cage-ride drop — make the drop enter the frame, mechCar) is
  the natural target** — game-queue, MYST continuity from #9010/#9016.
- #9016 is shipped — lane e's wrap carried a stale pointer to it ("check
  whether it landed"); it landed, and #9028 is the remaining MYST queue item.

## Fresh eyes note

**A projected box cannot tell a seated target from an occluded one — the ray
fan can; `spotNdc` now carries both, and gates read the center so
intentionally huge limbs may clip. And when a render "looks wrong", distrust
the preview: the downscaled screenshot lied twice this session (a pale moon
reads as a sky panel), while a 64×24 luminance grid plus one scanline through
the predicted pixels told the truth in a single command. Sample before
believing "missing" — and read the gate's output before diagnosing the
renderer.**

DEPTH: lane=a work=#9016 peak=82000 compactions=5