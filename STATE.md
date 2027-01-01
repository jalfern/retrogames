# STATE — forge lane a (M3 Studio 1), session 2027-01-01, 3h box

**Rewritten 2027-01-01 by the slot a session — #12901 item 3 (the
screen-pushing bear): the bear's sweep now CARRIES. PR #13020 merged as
`e60c989`.**

## What shipped this session
- **PR #13020 merged as `e60c989`** (via `scripts/forge-merge.sh`: main-ok →
  `static` pass → squash-merge → cleanup) — Ice Climber: the bear's committed
  SWEEP shoves instead of downing. Every overlapping GROUNDED body the charge
  catches is thrown by the get-up stagger's own machinery (`kickT`/`kickTo`,
  `CFG.shoveDist` 1.8 at `kickSpeed` 0.09, input dead until set down) — ALL of
  them, so the sweep scatters the wall of climbers instead of downs one.
- The laws that make it honest:
  - **Extended reach** (`c.y > e.y - e.h - 0.6`, feet > 30.05) catches a
    head-stack's feet (30.5) — the degenerate crown dodge is dead — while the
    hop apex (29.9) clears and airborne bodies dodge by physics (the carry
    asks `grounded`).
  - **Ownership**: a staggered body is owned — the bear passes through, no
    re-shove, no down — closing the ending-tick death sentence (the ending-tick
    marker reads `charge === 0 && cool === bearCool`; the fence-end `dir` flip
    carries the body away from the wall).
  - **The march and cool keep their teeth**: a set-down body touched by the
    awake bear is still downed. The shove is a reprieve with a position cost,
    not immunity.
  - **Kind-gated**: the topi's march never shoves.
- Reads as a carry: low thud + dust burst + shake 3 at the shove; the
  staggered body leans into its slide (boots braced, no stride bob) until set
  down.
- Gates at the merging head: `icecheck` 245/245 (7 new pins: carry-not-down
  with a life intact, input-dead slide at exactly `kickSpeed`, the ending-tick
  marker, ownership pass-through, set-down down with cause `beast`, the
  head-stack connect, the airborne exemption, the topi exclusion),
  `icecheck --mutate` 295/295 (3 new mutants `shove=false`, `shoveTicks=12`,
  `shoveDist=0` — each turns a pin red), `iceplay` 18/18, `watchcheck
  --only=ice-climber` 315/315, build green, eslint + lint:mario/fps/ai clean.
  Shot: `docs/shots/issue-12901/bear-shove.png` (bear at its fence just past
  the lunge, carried climber sliding away leaning into the carry, impact dust
  at the shove point, P2 watching from the trailhead).

`DEPTH: lane=a work=#12901 peak=81836 compactions=7`

## What a player gets now
The bear is the original's charging animal with teeth in both directions: its
committed sweep throws the whole wall of climbers off their ledge — a body
sliding 1.8 cells with dead input, scattered pairs, a stacker carried off the
head — but the hop still clears it by physics and a set-down body is still
downed by the march. The crown dodge is dead; the quiet window is earned by
timing, not by standing on the bear's skull. Live at
https://jalfern.com/retrogames/ice-climber (deployed chunk verified:
`shoveTicks`/`shoveDist` are in the prod bundle).

## What did NOT ship — handoff for the next lane a session
- **#12901 stays open (`building`)** — items 1–3 shipped (icicles PR #12902,
  nitpickers PR #12928, this). Remaining: **item 4 (floor variety)** and
  **item 5 (bonus stage)**. The bundle's law: it stays open until item 5
  ships; each item is its own PR off a fresh `origin/main`.
- **`padfitcheck` is red on main** — two SSX stick-pad legs
  (`ssxstick: over hud:meter`, chrome + webkit), pre-existing at my branch
  point, SSX is #12989's territory (other lane), and ice-climber is not in
  padfitcheck's game roster. My PR body notes it; do not fix it from an
  ice-climber lane — it is advisory (only `static` blocks) and owned elsewhere.
- **heist nightly advisory red** around the merge window (forge-merge flagged
  it; rule 3 — advisory, not mine to own; the warden's RED MAIN owner path
  governs it if it persists).
- My worktree `~/Dev/forge-worktrees/retrogames-forge-ice-bear-12901`: after
  this wrap PR merges it re-detaches at `origin/main` (forge-merge cleanup),
  clean, reusable for the next #12901 resume. Dev server stopped with
  `scripts/devstop.sh` at wrap.
- Ladder at fire: no halt, no steer, no red-main handoff, no player `feedback`
  bugs in ice-climber's queue, no `game-queue` item ahead of the bundle. The
  bundle IS the live work — item 4 next (floor variety: the two remaining
  floor-species gaps in the README's OPEN bullet).

## Open questions
- None filed this session — every decision came from the bundle's locked
  design or Jon's settled words. Pre-existing AWAITING jonq (never waited on):
  #12841 (lane:qa, Bubble Bobble behaviors), #12697 (lane:b, GRIND CITY
  ground default) — the warden's sweep takes the defaults.

## Lessons
- **The get-up stagger's machinery IS the shove** — reusing `kickT`/`kickTo`
  instead of inventing a new displacement law meant the carry inherited the
  input-dead slide, the set-down timing, and the lean draw for free; the new
  code is one law (who gets kicked) + one read (the lean), not a physics
  system.
- **Pin the reprieve, not just the punishment**: a shove that never downs
  invites the "immunity" exploit reading, so the pins prove BOTH halves —
  carry-not-down with a life intact AND set-down down with cause `beast`. The
  mutants (`shove=false`, `shoveTicks=12`, `shoveDist=0`) each turn a pin red.
- **A shot's particles age on PAINTED frames, not sim ticks**: with the loop
  locked by `reset`/`step`, stepping the sim further slides the body away from
  the bear while the dust burst stays alive — the capture window is paint-time
  (`--settle` short), the action is sim-time (step count). Step 20 for the
  separated pose; step 8 was still one blob.
- **Portrait viewport for portrait games**: the nitpicker shot precedent
  (560×880 @ scale 2) reads; a 1280×720 landscape frames a thin action band at
  the bottom of the portrait canvas. Check `docs/shots/issue-*/` for the
  game's established geometry before composing.