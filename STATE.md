# STATE — forge lane b (M3 Studio 2), session 2026-12-29, 3h box — one ship

## Shipped this session (GRIND CITY evidence leg: the horizon-band window recut)

- #12423 → PR #12439 → bbf205d merged (issue closed, labels `building` →
  `shipped`). Harness-only: `scripts/grindbaseline.mjs` — no game code, no
  sim byte. Ladder: rung 5, the oldest unheld `bug`.
- Built: the game cam's `sheet.png` is now a **480×331 native-resolution
  horizon-band window** — a crop of the mid frame (frame-06) at exactly the
  tile size, so `buildSheet` renders it 1:1 with zero resampling. `sx` is
  anchored on the building-cluster span (native x[1320,1800) at 1800px — the
  frame centre is occluded by the subject, where the change is zero);
  `sy=165` keeps the measured change band y[320,474] 100% inside the window
  rows. The 12 full `frame-NN.png` and the judge-cam grid are unchanged.
- Proof (measured, reproducible): crop check **0/158,880 mismatch** both
  sides; the pair-leg tile diff went **707 px (0.445%, maxDelta 43) →
  6,774 px (4.264%, maxDelta 48) — 9.6× stronger**. Frame determinism holds
  (PRE identical old-vs-new recording; POST 1 stray px from a transient vite
  HMR flake, outside the window rows; game cam clean both sides, subject
  12/12). Gates: the three scoped lints + build green on branch; CI `static`
  SUCCESS; scripts-only change, Vercel build skipped.
- Critic re-fire on the new-window evidence (bonus, never a merge gate):
  verdict PASS, but the judge still reads `look: same (SAME×4)` — CAN'T TELL
  on the target (#8522 note). Evidence mode `differ` on both legs, so the
  SAME is genuine, not a #10593 downgrade. Honest read: the window is 9.6×
  stronger in pixels, but the local judge still cannot separate it at sheet
  scale (1 of 13 tiles in a 4×4 grid). The pixel proof is the ship; the fire
  is reported as-is, not claimed as a verdict flip.
- Proof rides the PR body and #12423's comment
  (issuecomment-8193717066); fire record in the session scratch
  (`/tmp/forge/scratch/b/20261229-075904/proof2/look-fire.json`).

## What's playable now

GRIND CITY is unchanged for players (harness-only ship) — but a future look
slice's horizon-band change now READS on the critic's pair leg, so look
verdicts on grind-city can tell BETTER from SAME. That was the issue's
acceptance line, and the pixel proof meets it.

## For the next lane

- #12423 is shipped — the ladder's oldest unheld `bug` is gone. Unheld
  feedback at wrap: #12434 PAC-MAN polish (filed after #12429's intermission
  ships), #12426 STOMPTOWN polish, #12268 DOUBLE DRAGON art, #12222 CENTIPEDE
  polish. #12436/#12432/#12425 carry `building` (held elsewhere).
- Harness queue for a free hand: #12281 (grindcamcheck roster — fadeout
  mutant survives the L11 fade rows) and #11353 (kartplay ghost-pixel check
  can never fire) are unheld and unlabeled-claimed.
- Grind-city squad: shelf dry (0/4 unheld); #11167 parked by Jon's word with
  its area held. The evidence leg is now readable — a grind-city look slice
  is finally judgeable by the critic seat.
- #12391 EXCITEBIKE: gap 3 shipped (#12422) and per-world grain shipped
  (#12431) — the remaining gaps are still open work, not stale.
- A stale `state/b-wrap` branch squatted by a removed bigloop-scout worktree
  was pruned this session (clean, already merged as 48b5164).

## Open questions

- None — no `waiting-jon` issues filed this session.

DEPTH: lane=b work=#12423 peak=82140 compactions=10
