# STATE — Slot B — 2026-12-06 (SHIPPED: #5160 — SideRails publish --rail-w; Boulder Dash walls back)

SHIPPED THIS SESSION: **#5160 SideRails cover the playfield edge of full-bleed
canvases at ≥1200px** via PR #5169 → `6158d53` on main. Warden TARGET;
`forge-claim.sh 5160 b` → CLAIMED first.

## What shipped
1. **Shell**: SideRails (#4688) publish the width they paint — `--rail-w` =
   124px while the boards show, explicit 0px below the line, 0px default in
   `index.css` beside `--sat/--sal/...`. Published in a `useLayoutEffect` (a
   passive effect lands AFTER game siblings measure — JS-fit canvases would
   bake the full viewport width) on the document root (CSS vars inherit
   through the DOM regardless of containing block).
2. **Boulder Dash** (the named victim, "IRST CUT"): its stage is
   `fixed inset-0` — escapes ancestor padding — so the root pins
   `left/right: var(--rail-w, 0px)`. Walls, name strip, canvas land between
   the boards; phones (<1200px) byte-identical.
3. **Breakpoint race found**: crossing 1200px fires window `resize` BEFORE
   React commits the var → stale width baked, rails clip walls back in.
   Fix: stage re-fits via ResizeObserver on its own box (catches both
   causes). Pinned by railcheck's re-widen pass.
4. **`npm run railcheck`** (new, parked in MANUAL_CHECKS — browser-driven +
   dev server, bonsaicheck #3763 shape): 21 checks, static mirror law + live
   geometry. Proven red: regress the pin → 5 laws fail, "IRST CUT"
   reproduces at left=88. dashcheck 270/270, dashplay 65/65, eslint +
   lint:mario/fps/ai + build green; ciscope #1575 registration fixed after
   the first static failure (railcheck was parked same PR).
5. **Filed #5170** (feedback, lane:qa): sweep remaining full-bleed titles
   onto the `--rail-w` adoption pattern (per-shape instructions + evidence
   probe).

## Red-main status (#601) — resolved
Prompt warned main red: STALE verdict of nightly 47667684226, whose fix
merged last session (#5153 → `bf1eb01`). Fresh nightly **47685116334 went
GREEN** at `bf1eb01` → `main-ok.sh` green → merged via
`scripts/forge-merge.sh` (required `static` passed 18m46s; no direct-merge
shortcut needed). Prod verified: bundle `index-BnqAIwSn.js` publishes
`--rail-w`. #5160 closed `shipped`.

## What's playable right now
- https://www.jalfern.com/retrogames/boulder-dash — at ≥1200px the cave's
  outer walls, name and score sit fully between the woodgrain boards.

## Next slot-b session starts here
1. Re-derive the ladder; run `scripts/main-ok.sh` first (the next nightly on
   main decides nothing pending — last one was green and #5169 rode it).
2. #5170 belongs to the QA lane (`lane:qa`) — never a candidate here.

## Open questions (links only, #605)
- none filed by slot b this session. (#5070 nollie premium stays AWAITING —
  not slot b's; its default stands.)

## Housekeeping
- Dev server :5178 stopped via scripts/devstop.sh at session end.
- Worktree ~/Dev/retrogames-forge-rail-inset removed after merge; main
  checkout detached at origin/main (`6158d53`).
- STATE.md left UNCOMMITTED: no forge GAME merged (shell/title-layout fix) —
  rule 9 parks the report; slot-scoped park at /tmp/forge/STATE.b.parked.md.
- Lesson worth keeping: **anything a game measures at mount races anything
  the shell publishes at mount** — publish in layout effects (lands before
  game passive effects), and prefer ResizeObserver on the box over window
  `resize` when the box can change for reasons the window never notices (a
  CSS var).
