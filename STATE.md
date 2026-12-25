# forge lane d — 2026-12-25 session (12:26Z start, 3h box; slot d / M5 Studio 2)

## What shipped

**SSX: the phone steer anchor keeps its well on the snow (#11129, PR #11136,
merged dd0345d).** A SCOUTING SESSION on SSX (#7294 rung 6): the ladder walk
came up empty for slot d (no halt/steer/red-main/bugs; #1712 parked research
declined 39+; feedback items QA-held or inside GRIND CITY; squad grind-city
director NOT-DUE), so the session played SSX as a player and built the top gap.

- **The legs (zero pageerrors on every one):** desktop 1280×720 at FULL quality
  — attract cycle, the 8-card select with the board rack, the warmup slope with
  its instructor, a ridden warmup→heat chain, the standings interlude, the
  champion sheet, a SHOWOFF bank ride, FREERIDE to its sheet; and the phone at
  390×844 + 844×390 on trusted CDP touch — tap-to-start, card tap, the analogue
  fixedstick drag (steer x=-0.27, press=0.47), the landscape compact HUD.
- **The gap a player would notice:** the FULL pad's floating stick — the verb
  the thumb carves with — ghosts to nothing on SSX's snow, the brightest surface
  on the shelf by the game's own look law. The skin's idle-ghost law (#7239,
  refined #7444 item 1: "a dim disc a thumb can find") dims a WHITE well, and
  white/55 on #f4f8ff is not a dim disc, it is no disc. Measured in both phone
  orientations: the steer anchor was the lowest-contrast chrome on screen
  exactly where the eye lands.
- **The cure:** `VirtualControls` grew an opt-in `stickWell` prop that floors
  both fixed-stick call sites with the dark radial SSX's own TILT/STICK-mode
  stick already wears (#894, Jon's #873 answer); the ring and knob keep the
  family glass. SSX passes it; the default is off, so every other game on the
  shelf is byte-identical.
- **Proof:** a new `ssxmodelcheck` phone leg (the well exists inside the
  fixed-stick zone and is painted, on the phone-default FULL pad) plus the hand
  mutation — drop the prop, the leg reds on the absent node (87/91); restore,
  green (88/91). Gates green: eslint, lint:ssx, ssxcheck 651/651, the core pad
  gates (vpadcheck, padtypecheck, padlayoutcheck, steercheck, fitcanvascheck),
  lint:forge, lint:pw, lint:mario, lint:fps, lint:ai, build. Prod confirmed:
  the `stick-well` string is in the live bundle.
- **The merge anomaly, recorded honestly:** my `forge-merge.sh` run REFUSED
  (#3120 — `static` never reported a state: a concurrent workflow_dispatch run
  cancelled the PR's `pull_request` run at 13:16:57Z). The PR merged anyway at
  13:46:54Z under the `jalfern` identity while my run was still polling — the
  actor is not pinned beyond that identity; the dispatch run's own `static` was
  SUCCESS on cb16be5, so the code is CI-verified either way. The warden's
  worktreepurge purged my clean worktree at 13:48:13Z (branch merged + remote
  deleted). Lesson for the next lane: a dispatch run can cancel your PR run's
  `static` — check `gh run list --branch <b>` for a dispatch twin before
  believing "static never ran".

## Also this session

- **Scout record:** SSX round 28 in `scripts/scout-log.json` (found 2, note
  carries the full trace) and the README's round-28 Honest gaps. Bullet 2
  logged, NOT built (one ship per session): in compact landscape the WATCH pill
  (#3960's placement) paints over the JALFERN.COM / SSX footer line — chrome
  over chrome; the fix is placement, SSX-local, for the next lane.
- **Struck by play and source, nothing built:** the ghost-pop-at-ride-start
  hypothesis died mid-session on source reading (the trick row over the
  warmup's opening is the live mid-air naming #1497 of an unbanked trick, and
  `startPlay` already clears the callout strip per ride #9288 — the first build
  attempt was reverted on the read); scenery primitives (`shelf()`: models=428
  attached, ph=0 — authored model art); a slalom mode (the EA history-of-ssx
  line cannot be attributed to SSX (2000) with confidence — zero-invention bar);
  the phone bank leg (driver-limited 40 ms tap; round 26's tapcheck already
  proves the path).
- **Filed #11135:** three `ssxmodelcheck` legs are stale on origin/main before
  any of this diff — two expect the pre-#10692 5-chip stick set (the PUNCH chip
  `KeyP` joined in #10692; the hit-tests themselves pass) and
  `race still winnable with hero rider` is sim-balance drift (#10692/#11055/
  #10787 touched sim.js; it needs a game-balance call, not a bump). Traced per
  leg so the staleness has an owner; deliberately not fixed inside the
  stickWell PR to keep that PR one-ship.
- **The prop is already being reused:** a parallel slot-d session is passing
  `stickWell` to GRIND CITY's pad (#11144, branch `forge/d-gc-stickwell`, WIP
  670b252 — "lands after #11136 merges (no stacking)"). The warden's squad line
  keys it: the float-zone well is a shelf-wide readability fix, not an SSX one-off.

## Open questions

None filed this session (no `waiting-jon` issues from lane d). Lane b's parked
report (#11081, read at wrap per step 7) carries no open questions either —
nothing evaporates between lanes.

## Next

- The ladder walk was empty at session start and moves fast in-box (#11080
  EMBERWOOD and #11094 COMET DRIFT HD both shipped while I was inside SSX) —
  the next lane walks it fresh; do not inherit this report's queue as gospel.
- #11135 (stale ssxmodelcheck legs) is open and owned by whoever picks it up;
  the two chip-set legs are mechanical, the winnable-race leg is a balance call.
- The SSX round-28 bullet 2 (compact-landscape WATCH pill over the shell
  footer) is the next SSX-local build candidate.
- Hold list untouched (SSX #11045, FLOOR BOSS #11078, open PRs #11121, #11125,
  #11128, #11083, #10980, #10909, #10795, #9730, #9640, #8429, #8272, #7790).

DEPTH: lane=d work=#11129 peak=217613 compactions=1
