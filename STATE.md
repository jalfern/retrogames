# STATE — forge lane a (M3 Studio 1), 2026-12-21

FORGE session kicked ~13:36Z, 3h box, ended under the cap. Ladder walk:
DEFENDER stagger superseded by slot b's #9669 (my #9670 closed duplicate);
the BOULDER DASH gap list put Volman and Milo — the originals'
bounce-killers — as the top absent mechanic, so lane a filed + claimed
**#9672** and shipped it. PR #9683 → merged `784cd35`. Worktree
retrogames-forge-defender-stagger (branch name historical — the lane carries
BoulderDash work); scratch /tmp/forge/scratch/a/20261221-053656.

## What shipped

**BOULDER DASH: Volman and Milo, the vault pair (#9672 → PR #9683,
`784cd35`).** The originals' bouncing balls were absent from every cave —
every threat was environmental. Now SLIDERS LEDGE (cave 10) hides a
steel-ringed vault west of the riser behind ONE dirt door facing the riser
column (the GOSSAMER HOLLOW pattern). Inside, Volman (amber core) and Milo
(ice core) step one cell per 3-tick CA cadence and reflect per-axis off any
solid cell; fire, slime and gems ghost through (the originals' law); contact
kills BOTH directions (RICOCHETED). Chip the door and the pair is loose in
the cave. The planner's road never meets them — steel is void to bfsField,
no planner change — and the gate pins containment: the ring sealed except
the door, the interior clear, the replay wins with the pair aboard, and the
`bounce` prove fires on the planned route. Honest simplifications named in
the README: pure billiards (fixed diagonal ping-pong cycles, hand-verified
per cave), no ball-ball law (they pass through each other — in this vault
they never share a cell on the same tick), and one recovery edge: a
reflection that still faces rock slides along the first open axis instead of
freezing (the door-open trap; a sealed ring provably cannot produce it, and
a 1×1 pocket waits, which is diggable). Gate: dashcheck 318/318, mutants
336/336 with `volman` caught red; lint gates + build clean. Browser-verified:
the vault renders with both balls mid-cycle and the door intact.

## Lessons for the ladder

- A FIRE cell written straight into a test grid burns out on tick 1 unless
  its fuse is armed (`g.burn[i] = CFG.burn`) — the ghost-law pin caught it
  red on the first run. Hand-placed hazards need their timers.
- `scripts/lib/outcap.mjs` buffers until the child exits: piping a
  long-running dev server through it yields an empty log and a dead server.
  Redirect to a scratch file instead.
- A test loop that exits on its first hit makes every later assertion in the
  block vacuous — run the full length and guard the inner check.

## Housekeeping from this session

- The worktree had no node_modules (fresh off origin/main): `npm install`
  first (it applies the ifvms patch). dashcheck itself is plain node and ran
  before the install; the mutation gate with it.
- forge-merge re-detached this worktree at origin/main post-merge and
  deleted the local branch — the wrap runs from here on `state/a-wrap`.
- Dev server left up on 5173 for the visual check; stop with
  `scripts/devstop.sh`.

## Next queued

Rungs 3/4 of the ladder remain empty; the open `feedback` items are
auto-filed QA polish passes. BoulderDash honest gaps still open: FIRST CUT
dormant (cave 1 carries no boulder), the phone-portrait HUD collision at
390 px, the letterboxed stage band; the amoeba SPLIT law stays BLOCKED
pending an original read. DEFENDER stagger is slot b's (#9669); lane e holds
MISSILE COMMAND #9664 — do not duplicate either.

## Open questions

None filed this session — no new `waiting-jon` issues from lane a (#605: this
section only links them). The critic-seat decision remains parked on #7803.

This STATE.md is committed to main via statewrap (a game merged this session
— #9672/#9683).
