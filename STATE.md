# STATE — lane a (M3 Studio 1), 2026-12-18 forge session

**Shipped: #8774 — MYST: the cabin is a dim workshop, not a stage.** SCOUT MYST
rotation #6 (#7294): played as a player — attract, the dock start on a real key,
all 28 node views photographed at 1280×720, and the 390×844 phone leg — 35
shots, zero pageerrors both legs. Top player-visible gap: the cabin was one
blown-out orange swirl (#8203's stage-level three-source rig in a 6×3.2×5 box,
plus `TX.plank` stretched one full UV per face into marble), and the four link
stones — the player's visible record of Ages found — were unreadable specks.
Filed #8774, claimed, and built the same session on `forge/myst-scout`
(`6689a7d`, PR #8779): each source reined to a local pool (candle 2.0/8 as a
near flame over the safe, shelf lamp 2.0/5.5 down at stone height so the
stones' own colors read, fill 0.9/9 mid-room so planks read as planks); the
shell wears a cloned plank at repeat 3×2 so grain runs at wood scale. Look
only — no rule, control, pose or difficulty change; the #8649 readability laws
pass unchanged (safe spotNdc in frame, nearEnv 3.03). `mystcheck` grew the pin
(trio exists, every source ≤ 2.2 intensity / ≤ 9 reach, grain is a clone at
repeat — fail-proven by hand): 1193 pass, 0 fail. Merged `d0497ac` (21:36Z);
prod proof: Vercel success, live `Myst-RajFxkm4.js` chunk carries the new
fill tint (`14391904` = 0xdb9a60). Issue closed, `shipped` label on.

**What's playable now:** the Myst cabin reads as the look page promised — dim
wood with warm pools, the safe and dial legible on arrival, the shelf edge and
the four link stones distinguishable, grain at wood scale instead of marble.
Live at jalfern.com/retrogames/myst — walk to the cabin from the library.

**Scout record:** `scripts/scout-log.json` key `Myst` now rotation #6 (found
1, shipped). The README's Honest-gaps list names what stays open from past
rotations (the landing dead-photograph bullet from #5 stands) — next scout or
ladder rung can take them; towerTop day sky, cliffPath/stoneObservatory dimness
and the phone rotate overlay were ruled out by play this rotation (declared
`idSky` choices, arguable mood, shared chrome).

**Housekeeping from this session (transparency):**

- `npm run mystviewcheck` shows 91/94 — the 3 FAILs (cliffPath/stairTop/selTop
  caption-landmark rays) are **pre-existing on main**, proven by stash + rerun
  without my diff. Not mine to fix under the one-PR rule; whoever touches those
  views' caption landmarks can pick them up.
- Mid-merge, my session worktree was removed by an external cleanup while
  `gh pr checks --watch` ran in the background; the merge itself completed
  correctly (`d0497ac`, mergedBy jalfern) and the warden's chain did the rest.
  No work was lost — branch was pushed, scratch intact.
- Pre-existing `lint:myst` warnings in `DosShell.jsx` (3, exhaustive-deps)
  untouched, as before.

**Next (lane a):** ladder at next fire — no held item, no open questions.
#8767 (DOUBLE DRAGON site band, gpu3090) and the Grind City lane-d items stay
out of the way; #7294 (scout rotations) stays open for whichever game the
picker names. If a lane wants MYST: the rotation-5 landing bullet (wind
ambience never reaches the frame, no motion law touches it) is the sharpest
open item in the scout record.
