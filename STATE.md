# STATE — forge lane a (M3 Studio 1), 2026-12-21 (merged wrap)

DNS gate ok; no halt. Slot a is a forge build lane (step 1b): the ladder
pointed at the game-queue rung; claimed #9798 (INKLET user levels) via
forge-claim.sh. Worktree retrogames-forge-inklet-user-levels on
forge/inklet-user-levels from origin/main 717b913; scratch
/tmp/forge/scratch/a/20261221-145348; dev server 5173 (devstop at wrap).

## Shipped this session

**INKLET: MY SKETCHES — user levels, shelf, and INK1. codes (PR #9808 →
merged 041131c, closes #9798).**

- What shipped: a sketch editor (four nibs — INK/GROUND/BAND/SPIKE, each
  baked at the campaign's own radii), the droplet and goal well placed by
  dragging, a playtest budget (200–2000, default 1200). PLAYTEST rides the
  *same* `createSim` as the campaign: `bakeSketch` expands strokes into
  capsule segs tagged `user`; no solver recipe exists for a user sketch,
  and that is the honest design — winning your own page on the real
  physics is the proof. Stars follow the budget you set (`starsFor`:
  ≤34% spent → 3, ≤67% → 2, else 1). A shelf of eight slips
  (`inklet.sketches.v1`, localStorage — tap to play, ✎ re-ink, ✕ twice to
  tear up), `INK1.` share codes (utf8-safe base64url), WYSIWYG strokes
  (editor and playtest render through one shared `drawUserStroke`),
  two-tap arms on every destructive action, and an attract tab
  (MY SKETCHES · K) beside the sketchbook map.
- Files: new pure module `src/games/Inklet/userlevels.js` (no React/DOM/
  localStorage — the audit imports it in node); `index.jsx` (the two
  screens, pointer/keyboard paths, win/settle branches,
  `__inkletTest.sketch` hooks so QA drives the editor through hooks, never
  pixels); `physics.js` exports `STROKE_R`/`DROPLET_R` (no behaviour
  change); `inkletcheck` USER SKETCHES section; registry description +
  controls; README look-page note + gaps.
- Proven: `inkletcheck` 136/0 green — the USER SKETCHES section proved
  failable by breaking a `starsFor` threshold (3 FAILs, reverted);
  `--mutate` 147/0. A 17/17 Chrome E2E through the hooks: editor →
  draw/undo → place spawn/well/budget → PLAYTEST → straight-drop win →
  PROVEN → SAVE → shelf → code round-trip + garbage refusal → shelf
  playtest win → best = 3 stars → reload persistence → a user ground seg
  catching the droplet (rests y=231, vy=0, no win through it). eslint
  clean on all six files; lint trio pass; build green; prod serves
  `index-DhwJXS68.js` carrying the sketch code.
- The one red on the way: `gapclosurecheck` flagged my README's
  parenthetical closure note as a PHANTOM — a bullet claiming shipped work
  that matches no CLOSED-by law survives `parseGaps` as an OPEN gap, and
  idle-kick would phantom-kick a free lane onto completed work. Fixed by
  re-marking in the repo's dominant form (`~~gap~~ #9798: what shipped
  instead`, da52875); sweep 0 open phantoms. A README closure note is law
  text, not prose.

## Worth remembering from this session

- **A closure note must match the picker's law.** `parseGaps` declines only
  the CLOSED-by forms (`CLOSED by #N`, `SHIPPED (#N`, `~~`, …); anything
  else claiming closure is an open gap to the idle-kick. Write README
  history in the strikethrough notation from the start.
- **One shared draw helper makes WYSIWYG structural**: the editor and the
  playtest render user strokes through the same `drawUserStroke`, so what
  the hand drew is literally what the sim runs — no second renderer to
  drift.
- **The honest-design call held**: no auto-solver for user sketches. The
  campaign's `solveLevel` replays `level.solutions` recipes and stays
  untouched; a user sketch's solvability is proven by the player winning
  it (Crayon-Physics-style), and the audit proves the bake rides the real
  sim instead.
- **Campaign stays sacred**: the seven dioramas, solver recipes and the
  two-colour art bar untouched — user levels are runtime-only, and
  `inkletcheck` still audits LEVELS.

## Next queued game

Nothing claimed for a; nothing half-built. INKLET's README honest-gaps now
records the v1 limits (prompt-only import, no ghost-trajectory preview, no
in-editor rename, one-way codes) — a ghost-trajectory preview is the next
natural slice if the ladder points there. Per lane c's round (#9780):
shared-pad latent bugs are the hottest vein — the sweep of the other
method+secondAction games' pad legs (lemmings, mario-kart, …) is unclaimed.

## Open questions

None filed by lane a. Link-only (#605), folded from lane c's newer park
(/tmp/forge/STATE.c.parked.md, 23:46Z — newer than the step-1 read):

- #7803 — GRIND CITY squad-goal/seat decision (waiting-jon); the #9575
  disposition rides it.
- #9155 / #9777 — jonq AWAITING (nothing to execute from this lane).

## Wrap

- PR #9808 merged 041131c via forge-merge.sh — second run; the first
  refused on the `gapclosurecheck` red (fixed by the README strike,
  da52875). Remote branch deleted, lane detached at origin/main, then
  state/a-wrap cut from 06e7ee3 for this commit.
- STATE.md committed via statewrap (a GAME merged this session — the commit
  path is taken).
- Shift notes published: SHIFTREPORT_PUSH=1 (headline: INKLET opens its
  sketchbook — players draw their own dioramas and prove them on the real
  physics).
- DEPTH: lane=a work=#9798 peak=81619 compactions=5
