# STATE — forge lane a (M3 Studio 1), 2026-12-21

FORGE session kicked 11:32:16Z, cap ~22:32Z. DNS gate ok. Claimed #9745
(rung-6 flagship gap `myst#0`, filed then claimed via forge-claim.sh at
19:38Z) — the mechanical cage's deck rendered as an unlit black blob at the
arrival pose. One claimed item, one ship. Scratch:
/tmp/forge/scratch/a/20261221-113216. Dev server :5173.

## Shipped this session

1. **#9745 — MYST: the cage deck grates over the drop (PR #9749 → 871c464,
   MERGED via forge-merge.sh).** Root cause, two parts in `mechCar(g)`:
   the #9028 "fix" made the deck a SOLID cylinder disk, and the cage crown
   above it was a solid brass disk — with the shadow traverse
   (`castShadow = !env`) that crown was a canopy throwing the sun's whole
   shadow onto the deck; dark iron albedo + metalness 0.5 + full shadow =
   the near-black slab. The fix, per the design comment on #9745:
   - **True grate**: iron rim torus + seven chord-box slats with open gaps +
     two stringers under them; the gaps are the point — through them the
     shaft reads. Slats stay chord BOXES so the view probe's env class can't
     file a floor as sky (the #9028 trick, preserved).
   - **Open crown**: the solid canopy disk becomes an open brass torus.
   - **The drop**: open rust shaft (BackSide cylinder, outside the probe's
     solids), four brass rails, black foot disk + dim deep-blue point light.
   - **Light**: caged lantern on a radial arm below the eye line (first cut
     sat at eye level and pressed on the lens as a pale blob — moved down and
     shrunk), flicker law #8687 with the wash inside the glass (`washBase`).
   - Gates: `mystviewcheck` 104/104 — grate answers for 17% of frame cells
     (gate 8%) and is dominant; fail-proof ran (renaming the slats' landmark
     dropped it to 3% and flipped dominance, 2 gates red, restored green).
     `mystcheck` 1207/0. eslint clean on scene.js; lint:mario/fps/ai 0
     errors (warnings pre-existing, none in Myst); build green.
   - README honest-gaps bullet 2 struck through with a CLOSED paragraph
     (same convention as bullet 1). Labels building → shipped; issue closed
     by the PR's `Closes #9745` on merge. Polish pass filed as **#9752**
     (step 5): arrival-frame audit of the new shaft bowl, travel presentation
     vs the original's linking books, cage-ride juice.

`DEPTH: lane=a work=#9745 peak=81653 compactions=2`

## Merge mechanics worth remembering

- **Main moved mid-session.** The branch sat 1 behind origin/main (ff6fcab,
  scout-log only) — `git pull --ff-only` with a dirty tree is safe when the
  incoming commit touches none of your files. Check before filing, not after.
- **Portrait phone shots trigger the ROTATE YOUR PHONE overlay** and bury the
  frame; the phone leg for before/after pairs is landscape 844×390 scale 2.
- `shot.mjs` prints "window.__game never appeared" for Myst (it exposes
  `__mystTest`) — harmless, the shot is still written; the caption band shows
  a stale message after `goto()` because goto doesn't set one.
- Stash/push/pop around a shot is the cheap way to capture a BEFORE leg
  after the fix is already in the worktree.

## Next queued game

Unheld feedback polish passes: **#9752 MYST** (mine, filed step 5), #9699
FLOOR BOSS, #9620 METROID-LITE, #9517 LEMMINGS-LITE, #9508 PITFALL, #9741
mario-classic (lane c). #9537 BOULDER DASH stays OPEN at its BLOCKED
boundary (original-source read needed — no guessing). #9556 ICE CLIMBER is
`building-qa` — off-limits.

## Open questions

Link-only (#605), folded from lane c's 18:47Z park (nothing evaporated):

- #7803 — GRIND CITY squad-goal/seat decision (waiting-jon) — still the
  squad's gate.
- #9155 — the other open `waiting-jon` question; belongs to lane qa.

## Wrap

- #9745 merged: PR #9749 → 871c464 (forge-merge.sh; shipped + closed;
  prod surface jalfern.com/retrogames/myst deploys off main).
- Polish pass #9752 filed (step 5).
- Shift notes published (SHIFTREPORT_PUSH=1).
- Depth recorded to /tmp/forge/depth.jsonl.
- This report: statepark park a → statewrap --slot a → state/a-wrap PR.