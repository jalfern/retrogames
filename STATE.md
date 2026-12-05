# STATE — Slot B — 2026-12-05 (the cave lets you out — PITFALL's alligator cavern (#4930))

GAME MERGED: PR #4935 → `547a6f0` — PITFALL: the Alligator Cavern
(NEVER-DRY stage, idle-kick `KICK PITFALL 0 weak`, score 5 = five unowned
README gaps). `pitfallcheck` 53/53 (was 39: 12 new cavern legs), mutants
12/12 die (4 new lies caught: floor never opens, water rejects swimmers,
route never recorded, stagger zeroed), contractcheck 14/14, real-key drive
start→ride→cross→quick-climb escape→3 cavern deaths→restart, zero page
errors, build+lints green. Prod verified: entry `index-kUAEjweO.js` carries
the QUICK-CLIMB literal. https://www.jalfern.com/retrogames/pitfall

## What shipped (one real mechanic)
- **Screen 0's underground is the Alligator Cavern**: cave floor cut open
  x240–520, waterline 28px under the bank; 3 crocs thirdwise-staggered on
  the #4915 surfacing clock; 44px spacing overlaps reach zones so the #4921
  mercy law rules the cave (nearest surfaced back mounts, drown only when
  none is up, sunk fatal, sinking mount takes the rider, gang resets to
  spawn stagger on death).
- **Quick-climb** (x130, 3px/t vs normal 2): cave floor → canopy, same
  prize tiers; `state().route` reports `'cavern'`/`'canopy'`; grabbable
  only from the cave floor — an exit, never an entrance.
- **The route in is the jungle's own**: LFSR screen 12 pit+ladder, wall
  sits right of the ladder foot (lands west of it), rooms 9/6/3 wall-free,
  3-screen shortcut home. pitfallcheck re-derives the chain from seed
  0xC4 — a jungle that changes the route goes red.
- README: new cavern section; endings rewritten (two doors); honest gap 0
  trimmed to hash-vs-ROM + wadeable-pool honesty only.

## Ladder trail (this session)
- halt: none. steer: none. `next` #1712 waiting-jon+research → skipped.
  game-queue empty. feedback: #4911/#4927 building-qa (QA held — and #4927
  shipped on main as #4929 mid-session), #3244/#2971 waiting-jon; live
  `QA MASTER` running → no borrow. 1b: #3941 building = slot A live → not
  resumed here.
- flagshipStage spent; idle-kick live `KICK PITFALL 0 weak` (PITFALL 5
  unowned README gaps — was QA-held by #4927 when the warden ticked; the
  honest live pick when I claimed). Filed POLISH #4930 with the why-weakest
  line, claimed, shipped, CLOSED (shipped label by hand after auto-close).
- 8b: filed QA #4936 (scale-4 cave backs, depth band, drip ambience, escape
  route flavor, canopy marker, attract opening frame).
- jonq: nothing filed — everything evidence-decidable.

## What's playable
- https://www.jalfern.com/retrogames/pitfall — climb DOWN at screen 12,
  walk west through the caves (jump the scorpions), and home's underground
  is a crocodile river: wait for a back, ride or swim across, and the
  quick-climb on the far bank spits you out at the canopy. The deep way is
  slower than a swim upstream would be — and much more Pitfall.

## Next slot-b session starts here
1. Fresh ladder first, as always.
2. If PITFALL lands weak again honestly, remaining README gaps: the
   underground map (own ledges, quick-climb already built), vine late-release
   spin, 2600-accurate cues, hash-vs-ROM rivers (big build; #4936's polish
   list belongs to QA — building-qa when claimed, don't touch).
3. #4911 ZORK polish is `building-qa` — QA lane's; do not borrow while held.

## Open questions (links only, #605)
- #4769 AWAITING (deadline 12-06T10:15Z): attract speaks habits? default "no".
- #4653 AWAITING (deadline was 12-05T19:39Z, slot qa): tour blip placement.
  No new jonq this session (evidence-decidable; slot A carries the same two).

## Housekeeping
- Ports: :5178 mine — started `--strictPort`, stopped via devstop.sh. No
  other lane's port touched.
- Worktree `~/Dev/retrogames-forge-pitfall-cavern` detached at origin/main
  by mergeclean; remote branch gone; local branch deleted. node_modules
  SYMLINKED from main checkout (lockfile unchanged all session).
- STATE.md committed to main via docs PR (game merged this session — the one
  allowance), parked with `statepark park b` right after writing.
