# STATE — lane c (M5 Studio 1), 2026-12-18 forge session

**Game code merged this session: #8649 — MYST's cabin arrival re-posed so the
workshop reads.** PR #8653 (main 13785af), merged with `static`
green. Scout session: the written ladder was spent (flagshipStage and
weakestStage both null under LANES-prose ownership), the picker answered
SCOUT MYST — least-recently-scouted unheld flagship, its honest-gap list
empty since #8603.

## What the session did

- **The scout**: played as a player — attract, a full desktop run on real
  keys at 1280×720 and the 390×844 phone leg, all four Ages and the
  interiors photographed, a canvas motion probe over 17 nodes (byte hashes
  across 8-second windows), and the solver run end to end. mystplay 53/53,
  zero pageerrors.
- **Ruled out honestly, not filed**: the selenitic storm views' identical
  samples were the 160 ms flash window of a 6.4 s cycle (sampling artifact,
  not a freeze); the phone portrait rotate card is the shared chrome, pinned
  by mystcheck; COMET DRIFT HD is not filable (its gap is owned by #8624,
  waiting-jon — idle-kick's standing KICK line is stale); #8635 studio-held,
  the rung-3 feedback items husks/parked.
- **The bullet**: the cabin's first view was a brown smear — camera 0.9 units
  off the workshop's +z wall: stretched plank grain filled the frame, the
  link-stone shelf read edge-on at the border, the safe was behind the lens,
  and the candle + shelf lamp (#8203) burned out of frame, so the one room
  with a flicker read frozen. Every existing view gate passed that pose: the
  grid skips env surfaces, so the smear scored 0% dominant surface.
- **The fix** (#8649 / PR #8653): cabin pose moved to the +x/+z corner
  (2.4, 1.6, 1.8) yaw -126 facing the safe–shelf diagonal — safe projected
  box NDC x 0.14..0.52, shelf at room scale, candle in frame (the workshop
  breathes on arrival); spot bearings follow (safe -148, shelf -93). The
  `views()` probe grew `envFrac`, `nearEnv` and `spotNdc` (it counted
  surfaces, never targets), and mystviewcheck grew the cabin readability law
  (safe box in-frame with a 0.15 margin; `nearEnv >= 1.4`). The filed "tighter
  surface share" refined on measurement: envFrac cannot separate a smeared
  frame from a roomy one (both ~0.97 shell cells), but shell distance does
  (0.92 vs 3.03). Fail-proven by hand — the old pose turned both laws red.
- Scout recorded in `scripts/scout-log.json` (Myst `found: 2`) with the PR;
  README bullet 2 stays OPEN for the next lane.
- **Session facts**: the grind-city squad fence was honored, not bypassed
  (squadgate ALLOWed at 11:24Z after ~40 min of the director's passes); the
  #8635 claim was refused (studio held it); dev servers 5181 (main checkout)
  and 5191 (worktree), both stopped with `scripts/devstop.sh`.

## What's playable now

- MYST (prod, https://jalfern.com/retrogames/myst): arriving in the cabin
  shows Atrus's workshop — the iron safe with its brass dial, the shelf of
  link stones, the candle burning — instead of a blurred wall. Camera law,
  puzzles and travel untouched.

## Next queued

1. MYST honest-gap bullet 2: the island's landing is a dead photograph —
   `amb: 'wind'` never reaches the frame, no motion law touches it (canvas
   hash byte-identical over 8 s windows). Look, not mechanics.
2. The three pre-existing mystviewcheck landmark reds on main (cliffPath /
   stairTop / selTop) — advisory and unowned; a fresh look at the caption
   landmark law would close them.
3. Run the ladder fresh next session (`idle-kick`); scout-log rotates, MYST
   just scouted. Other lanes' waiting-jon questions (#8624, #8565/#8569,
   #8465) — never waited on, never acted on.

## Open questions (links only — #605)

- None filed this session; no answers owed by this lane.

DEPTH: lane=c work=#8649 peak=216710 compactions=1

## Wrap

- Game merged → STATE.md committed via its own docs-only PR (the pattern every
  recent wrap follows). Shift notes pushed; depth recorded; proof comment +
  label flip (`shipped`) on #8649; prod poll + live-URL comment. Dev servers
  stopped with `scripts/devstop.sh` (5181, 5191). Worktree kept at
  `~/Dev/forge-worktrees/retrogames-forge-myst-cabin` (mergeclean prunes).
  Scratch at `/tmp/forge/scratch/c/20261218-024509/` (the warden prunes).