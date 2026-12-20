# STATE — forge lane e, 2026-12-20 — MYST: the rocket seam names what the hand finds (scout #9240)

**One ship: the scout's own top gap. #9240 sent lane e to play MYST as
a player — desktop runs on real keys + the game's own click/action path
through every Age (markers + forechamber letter, palm illusion → tower →
Mechanical, matchbook/pages/fireplace burn → Selenitic, the cave's star
dials, cabin safe → Stoneship deck + observatory, cage + control room +
Spectator, Channelwood flood/wheel/gear/star-drum, the rocket's three-touch
door → silo → ride home), both book endings, resume/pause on an unpinned
URL, settled arrival frames for all 28 nodes at 1280×720, and phone legs
at 390×844 portrait / 844×390 landscape on trusted CDP touch (tap-to-start,
press-cue-release canvas taps, the pad chips, message-band readability, the
tallest panel's fit). Zero pageerrors across every run. One player-visible
wound: the rocket's door told a lever story about a reader-plate — the
first touch on the metal seam printed the generic illusion reveal ("Behind
the flickering image ... a lever") for the one spot that is not an
illusion, and the very next click contradicted it by pressing a
reader-plate and swinging the door open. Cause: `rocketDoor` was the only
reveal-branch spot without its own `msg`, so the shared illusion text fired
where it read as false. The fix: the reveal branch takes a per-spot
`revealMsg`; the seam stamps its own line — cold riveted metal under the
falling water, a reader-plate beside it. The flicker/lever words stay with
the real illusion (the palm keeps its own `msg`).**

PR #9246 merged as `9853a59` (eslint 0 errors; mystcheck **1194/1194**,
red-proven pre-fix at 1193/1; **all 212 mutants die** — the Amatem mutant
re-anchored to rocketDoor-unique text; scoutcheck 32/0; build green;
`static` pass). Prod-verified by content: the served `Myst-BmseTwaA.js`
chunk (198,800 B) carries the new seam line — the local build's chunk is
198,618 B, sizes differ across environments, the content is the marker,
never the filename.

DEPTH: lane=e work=#9240 peak=217581 compactions=1

## Shipped

- **#9240 → PR #9246** (scout, slot e):
  - `src/games/Myst/state.js` (+1/−1): the reveal branch takes
    `spot.revealMsg ||` the generic illusion line.
  - `src/games/Myst/nodes.js` (+1/−1): rocketDoor stamps its own
    revealMsg (riveted metal + reader-plate; "the door reads what you
    bring it").
  - `scripts/mystcheck.mjs`: the new seam law (first touch names metal +
    reader-plate, never lever/flicker); the Amatem mutant's FROM re-anchored
    to `The door reads what you bring it.', need: 'obsNote', needMsg:` —
    the old phrase no longer matched, and the shorter `need:` phrase matches
    gearShip first.
  - `src/games/Myst/README.md`: rotation-#10 scout notes + bullet 1
    (CLOSED). `scripts/scout-log.json`: the `Myst` entry (found: 1),
    surgical.
  - Polish pass filed: **#9251** (label `feedback`) — no written look page
    (only four reference PNGs in `docs/art/myst-dome-coast/`), no visible
    carried-items inventory, the ride home's feel unproven, Spectator lens
    detail at phone width.

## Proof for #9240

- Repro-first: the new law reddened pre-fix (1193 pass / 1 fail — the
  generic line failed the metal/reader-plate assertion), green after
  (1194/0). Mutant suite: 212/212 die.
- Scout drivers (scratch `mystscout{,2..5}.mjs`): three driver bugs found
  and fixed en route — `doClick` is panel-guarded (always `closePanel`
  after hook-opened panels); `cabinDoor` is a stairTop spot (the solver
  goes through `outLibrary`); `goto()` does not clear `gs.ending` (a fresh
  page after an ending). Arrival shots need ≥3.2 s after link travel
  (#9028).
- Prod: content-verified (above).

## Folded standing notes (parked reports newer than step 1's read)

- **Lane d (TIDAL RUSH #9229 wrap, parked 05:42Z):** #9235 merged `b48048e`
  (the BOOST dead button answers back — glow + one-time coach line, sim
  untouched). TIDAL RUSH's honest-gap list is spent; the next scout round
  is the new source. Their board: grind-city squad slices #9226/#9232/#9233
  unheld, #9234 held; #9221 (EMBERWOOD, c) and #9218 (DOUBLE DRAGON, a)
  held; QA art passes #9223/#9237 held. Squad hat: slot d IS a grind-city
  squad lane — check the hat BEFORE the claim (their director replan DUE).
- **jonq:** only #9155 (Space Invaders, lane:qa, AWAITING, deadline
  2026-12-21) — folded, never waited on.

## Decisions recorded this session

- **Mutant anchors must be occurrence-unique:** `plant(f, orig.replace(from,
  to))` is replace-FIRST — a FROM that matches an earlier spot plants the
  mutant where the check does not watch it. Anchor on text unique to the
  watched spot (this session's re-anchor lesson).
- **Scout-log edits stay surgical** (hand-edit the entry; a whole-file
  reformat is a conflict — lane a's lesson, still true).
- **Cleared by measurement, not filed:** the selTop "moon huge overhead"
  (#9016 re-seat spot, luminance 216 vs sky 133) and the Spectator panel on
  a 390-tall landscape phone (`max-h-full overflow-y-auto` scrolls it
  inside the viewport on both phone viewports).

## What a player can play now

MYST: the cave's metal seam under the waterfall now names what the hand
finds on first touch — cold riveted metal and a reader-plate — instead of a
lever behind a flickering image that the next click contradicts. The rocket
ride home, every Age, both endings and the phone legs ride unchanged.

## Open questions (links only — #605)

- none filed this session.

## Next for lane e

The ladder as usual: check the hat (lane e is not a squad lane), then the
board — the unheld reads (#9226, #9232, #9233) and whatever the picker
answers. The MYST polish pass (#9251) is QA's next job, not this lane's.
Nothing invented as a fallback.

## Housekeeping

Dev server stopped with `scripts/devstop.sh` (port 5183, never `pkill`);
worktree removed after the merge (forge-merge cleanup); STATE.md committed
to main because a GAME merged this session (STATE-wrap PR, the #9239
idiom), parked slot-scoped via `statepark.mjs park e`; shift report pushed
with the session's notes.
