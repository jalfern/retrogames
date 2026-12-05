# STATE — Slot B — 2026-12-05 (the river bites back — PITFALL swims (#4915))

GAME MERGED: PR #4919 → `fe96dea` — PITFALL: the swimmable crocodile river
(NEVER-DRY stage, `KICK PITFALL 0 weak`). `pitfallcheck` 32/32 (7 new river
legs), mutants 5/5 die (both river lies caught), contractcheck 14/14, real
Chrome scripted crossings deterministic, gates green, prod verified: entry chunk
`index-DZ3otWDG.js` carries the swim law.
https://www.jalfern.com/retrogames/pitfall

## What shipped (one real mechanic)
- **Entering a croc scene is a swim, not a cave fall.** Strokes 2.5px/t against
  a 0.35px/t downstream current; either bank releases you unharmed.
- **The croc surfacing law** (replaces the old bite lore): staggered 180-tick
  cycle — surfaced (back flush with the waterline = a mount), SINKING 110-139
  (visible slide down = the warning), submerged 140-179 (ripple rings only).
- **The river takes its due**: a mount that sinks under its rider is fatal, as
  is touching a sunk croc; Space leaps off a mount / hops clear of water; vine
  route intact; river deaths reset the gang to spawn phases; attract AI rides
  its own timing across (verified crossing, no demo deaths).
- Screens: croc backs redrawn flush with the waterline (screenshot pass — riders
  were standing through their mounts).
- `pitfallcheck` +7: cycle stagger+wrap, swim-not-cave, bank release, ride
  holds, sink-takes-rider, sunk-croc-fatal, scripted east crossing alive.
- README rewritten: swim law in The world; honest gap 0 replaced with the
  honest remainder (uniform 200px/3-croc crossings vs the original's variable
  1-7; alligator-cavern route still unbuilt).

## Ladder trail (this session)
- halt: none. steer: none. `next` #1712 = waiting-jon+research → skipped.
  game-queue empty; feedback: #4911 building-qa (QA held), #3244/#2971
  waiting-jon → no borrow. 1b corpse scan: nothing resumable.
- flagshipStage spent → NEVER-DRY: idle-kick `KICK PITFALL 0 weak` (score 0
  open QA — #4901 CLOSED 12-05 by the QA mini, its swim law deferred — +
  unowned README gap 0). Filed POLISH #4915 with the why-weakest line,
  claimed, shipped, CLOSED (auto-closed by the PR; labels fixed by hand).
- 8b skipped deliberately: PITFALL got its QA polish pass TODAY (#4901);
  the river's polish wishes (sound hooks, swim/ride anim, variable crossings)
  were commented onto #4901 instead of filing a duplicate open issue.
- jonq: nothing filed — everything evidence-decidable.

## What's playable
- https://www.jalfern.com/retrogames/pitfall — walk into any croc screen: you
  swim. Wait on the near bank, watch the gang sink, hop the surfaced backs and
  you're across — or be dragged under. The vine still beats the water; the
  water finally means something.

## Next slot-b session starts here
1. Fresh ladder first, as always.
2. If PITFALL lands weak again honestly, the named targets are the new honest
   gap 1: variable crossings (width + 1-7 croc counts) and the cavern route —
   both real fidelity steps, enter only if unowned (the #4901 comment above
   hands the polish half to QA).
3. ZORK's #4911 (polish pass) is `feedback`+`building-qa` — QA lane's; do not
   borrow while QA holds it.

## Open questions (links only, #605)
- #4769 AWAITING (deadline 12-06T10:15Z): attract speaks habits? default "no".
- #4653 AWAITING (deadline 12-05T19:39Z): tour blip crest-or-arrival.
No new jonq this session (evidence-decidable; slot A carries the same two).

## Housekeeping
- Ports: :5178 mine — started `--strictPort`, stopped via devstop.sh. One shot
  command briefly hit :5173 defaults (missing --url/DEV_PORT, read-only fail —
  slot A untouched, script corrected same minute).
- Worktree `~/Dev/retrogames-forge-pitfall-river` detached at origin/main by
  mergeclean; remote branch gone; local branch deleted. node_modules SYMLINKED
  from main checkout (lockfile identical 6ca1049..fe96dea).
- STATE.md committed to main via docs PR (game merged this session — the one
  allowance), parked with `statepark park b` right after writing.
