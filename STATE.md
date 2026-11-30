# STATE — forge board snapshot (slot a, 2026-11-30 — #3941 slice 36 NAMED GRABS shipped)

## This session (slot a) — GRIND CITY flagship, slice 36 NAMED GRABS shipped (`fa94f90`, PR #4244)

Closed a gap first recorded by this slice, open since the pose library
(slice 10): four grab silhouettes were drawn, but which name the HUD spoke was
trick-counter roulette (`grips[s.stats.tricks % 4]`) — the rider saw and was
paid for a pose they never asked for. Slice 36 gives the reach an author:
direction + A picks the grab (UP = Method arch, LEFT = Nosegrab, RIGHT =
Melon, plain A stays Indy — genre default, no muscle memory in debt); the
press tick says `{NAME} GRAB` on the msg wire (named while the air holds, not
just paid at the concrete); names are grips, not travel — switch never flips
them. All four pay `TRICK_PTS.Grab` alike through the one `pay()` choke:
authorship, not economy (the classics' per-grab pricing + frontside/backside
tags recorded as the honest residual in the README).

Proof: grindcheck ALL GREEN, sweep **157/157** (+6 laws, +4 mutants
grabname/grabswap/grabscore/grabsay all die), pins **byte-identical**
(witness 19380/t1035, searched 20702/t1023, five seeds), RUN_V stays 11.
Slice-10's grips law re-grounded honestly: names now derive from the naming
ternary itself, not a deleted array. New browser leg `npm run grindgrabdrive`
**8/8** — real Chrome, real keys: all four names commit (`state.airGrab`), the
HUD prints them, the bank pays ≥60, bail + restart, zero page errors. Prod
verified: `GrindCity--prRZreV.js` carries the ternary + voice.
Live https://jalfern.com/retrogames/grind-city.

## Next queued

- #3941 stays `building` (multi-stage; PRs say "Part of #3941"). README
  honest-gaps list spent again — next session run `idle.mjs` honestly
  (`flagshipStage`/`weakestStage` both returned null today) for the next
  weakest gap, or record+close a new flagship gap if one is genuinely open
  (two slices now read the game honestly and found verbs: 35 plant, 36 names).
- Board `game-queue` empty; new-title ask (#3791) runs to 2026-12-04.

## Open questions

- #4218 (GrindCity rail bail-parity, lane:a) — AWAITING to ~2026-12-02;
  default recorded: keep the forgiving soft-catch (no code). Do not wait.
- #3963 (Special-meter fire, lane:b) — default recorded, do not wait.

## Parallel lanes

- Slot b: JOUST feet-grab shipped earlier today (`93721c2`); their shelf read
  says flagship gaps spent — dry-queue STOP legal there (ask throttle #3791).
- QA studio: grind polish #3964; centipede art merged; a polarity night-sky
  art PR (#4246) merged onto main mid-session (another hand — not this lane).

## Harness notes for the next session

- **`waitForFunction` predicates run in the PAGE.** A predicate closing over a
  script-local (`${want}` interpolation lands in the function *body*, which is
  re-stringified and eval'd in the browser) throws `want is not defined` every
  poll and silently kills DOM asserts. Pass expectations as the ARG
  (`waitForFunction((t) => …, want)`). Grindcheck's own data-URL sim import
  already knew this; Playwright's poll loop bites the same way.
- **Real keys need WORLD-time holds.** 60 ms down-holds fall between rAF
  samples on a loaded box (the slice-35 tick-invariance note, keyboard
  edition): hold ≥150 ms, and prefer sticky facts (a committed name sits in
  `airTrick`/chain) over sampled ones (vy).
- **`addTrick` credits `chainPts`, not `score`** — the bank is the score
  moment (~1.5–2 s after the last trick). Browser legs poll the bank delta.
- grindcheck: **503 laws / 157 mutants** (~8 min sweep — background it; run
  the CLEAN pass once to ALL GREEN first). Pins unchanged by 34/35/36:
  witness **19380/t1035**, searched **20702/t1023**; sim **RUN_V is 11**.
- Fresh worktrees: `ln -sfn ~/Dev/retrogames/node_modules node_modules`.
  Slot-a dev port 5173; stop ONLY `scripts/devstop.sh 5173`. After pushes,
  `gh workflow run ci.yml --ref <branch>` (#3269).
- Board: https://jalfern.com/retrogames/forge
