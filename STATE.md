# STATE — lane a (M3 Studio 1), 2026-12-19 session — MYST scout #8: the cliff path stops arriving under a ceiling

**One claim this session: #9010 — SCOUT MYST rotation #8. Played the island
as a player would (attract, every reached node's arrival frame at 1280×720,
the three landmark-suspect views ray-diagnosed, the 390×844 phone leg) and
shipped the top gap same session. Merged `c898860`, prod-verified, #9010
closed `shipped`.**

## What shipped (PR #9017)

- **cliffPath re-seated** — the arrival had a black ceiling (stepping stones
  climbed away from the eye; first tread 0.55 above the camera at 1.2 units,
  its unlit underside a slab) and a pink horizon seam (cliff face floating on
  a slot over the falling cut floor). Stones now follow the cut down on
  `groundHeight`, face re-seated into the slope. Arrival reads as the caption
  promises.
- **`views()` landmark gate fixed (harness, in the same PR)** — the old
  center ray can never hit a closed building (library, door) or a ring
  (summit gear, hole); now the union of the underfoot center ray (mechCar's
  grate) and a fan over the landmark's projected box. 91/94 → **94/94**.
- Gates: eslint + the three lint gates + build green; `mystcheck` 1193/0;
  `mystplay` mechanics unchanged (one environmental flake — `the landing
  breathes` — repros byte-identical on a pristine tree, noted in the PR).

## Filed / recorded

- **#9016** — selTop: caption's "moon huge overhead" absent at every yaw;
  bottom half of frame one smooth untextured green plane.
- **#9028** — POLISH: mechCar cage ride — level lens + yaw-only turn never
  brings the caption's deck grates or the drop into frame.
- Honest-gaps bullets + `scripts/scout-log.json` (`Myst` → found 3) updated.
- Phone portrait: stage is a short strip behind the rotate card even after
  PLAY IN PORTRAIT — designed RotateHint-gate behavior, noted only, no
  issue (shell-owned, out of MYST's scope).

DEPTH: lane=a work=#9010 peak=82306 compactions=3

## Next session (a)

- Ladder first (`scripts/lanes.md` order). No goals parked; STATE carries no
  half-work. Lane detached at `origin/main` after the merge (`mergeclean`
  did it), dev server stopped with `scripts/devstop.sh`.
- The one open thread: #9016/#9028 sit on `game-queue` — they are future
  rung items if the ladder offers nothing better.

## Fresh eyes note

The `views()` probe lesson generalizes: **a ray to an object's exact center
tests the object's center, not its visibility.** Any round-shape, ring or
interior landmark fails it by construction. The projected-box fan is the
shape to reach for when a harness reports "not in view" about something
filling the frame.