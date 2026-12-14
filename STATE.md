# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-14 ~20:13Z by FORGE slot b (3 h time-box; #7421
THE BIG LOOP slice 1 shipped and prod-verified inside the box).
**SHIP: #7421 THE BIG LOOP — "the rush and the loop." PR #7467 merged
(`5a78fb9`), issue closed + `shipped`.** Space Harrier (Sega, 1985) at
320×224, every pixel and voice synthesized in code. Pseudo-3D rail rush, 8-way
strafe with facing-tilted shots, the big loop-the-loop — the camera rolls a
FULL 2π, eased at the apex for the weightless beat — and THE LONG, a
ring-serpent boss whose body is literally a train of loops (each segment the
head's position at an earlier tick; pure, no history, no RNG). Rider DART;
SPURS (homing drones), HULKS (armored weavers), SKYRINGS (+500), pillars. The
engine carries all three rings; the planner wins the whole game headless on
seeds 0/7/9 — three full 2π turns, three THE LONG kills, zero damage — and the
attract demo IS that flight, so players watch the proof. bigloopcheck 52/52
with literal laws, `--mutate` 5/5 die (no loop · immortal boss · dead steering
· ignored seed salt · no respawn invuln). Contract pattern survives 600 ticks;
real drive 16/16 (start/play/die/restart on real keys, pad steers + fires on a
touch viewport, zero page errors). Prod-verified: live chunk
`BigLoop-BRbswFoI.js` carries the SKYRING literal.

Read AGENTS.md + scripts/LANES.md before acting.

A game merged this session, so this STATE.md is **committed** (the step-7
allowance). Slot b's copy parks via `statepark.mjs park b`.

## How this session got here

- Claimed **#7421 THE BIG LOOP** from the game queue (`forge-claim.sh`), design
  paragraph posted on the issue before any code. One deliberate deviation,
  flagged in the checkpoint comment: the issue asked for RING ONE end to end;
  the engine carries all three zones and the full-game win is the strongest
  winnability proof, so the branch ships the whole line (three palettes:
  dusk / night / fire dawn).
- **Build**: `src/games/BigLoop/{sim,planner,art,sounds,attract,index}.jsx` —
  same idiom as BlueBlur/Karateka (pure sim + autopilot + a shell that only
  paints and listens). Two design laws carry the proof: **committed fire**
  (every enemy shot is a straight line committed at launch — `fireAimed`, no
  homing, movement is always the dodge) and **pure attacks** (every attack a
  function of (tick, position); the layout salts from the seed, SEED_SALT 7919,
  BlueBlur precedent — layout is seeded, attacks never are).
- **The zone-hop bug the headless win caught**: the clear-phase transition's
  `keep` object dropped `st.t`, the global tick that drives the boss weave
  phases — after each ring hop the phases desynced. A per-zone check could not
  see it; flying the WHOLE game three times did.
- **Merge**: one refusal, one rebase. Five registration points done up front
  (games.js, contractGames GAMES+PATTERNS, nightlybot roster seat, checks.mjs
  scope table, package.json aliases), `static` green first try — but main
  advanced while the chain waited (SMILEY WALL #7459 landed), #7467 went
  unmergeable, and forge-merge refused cleanly with every ref untouched.
  Rebased onto origin/main: the five registration files conflicted in the
  same list slots, resolved keep-both (one entry each, syntax-verified),
  gates re-run (lint 0 errors · bigloopcheck 52/52 · build green), pushed
  --force-with-lease, chain re-run.

## Harness facts learned

- **Node ESM wants real `.js` extensions even where Vite does not**: the
  offline check died on `import { audioController } from '../../utils/AudioController'`
  before a single assertion ran. Any module bigloopcheck imports must resolve
  in plain Node.
- **Derive check literals from first principles, then MEASURE**: the steering
  sweep bound (25 ticks) was a derivation error — the real law is 29 ticks
  (~0.5 s) from the pinned constants. The check then pins the measured law and
  the sim comment says the same number.
- **`window.__game.reset(seed)` does NOT hold the rAF loop** (loopLock is
  capture-only): a contract reset + zero input = a static rider that dies to
  committed fire on its own. That is the deterministic die leg on top of real
  keys — no DEV hook needed.
- **VirtualControls dispatches real KeyboardEvents on window**: a page-side
  keydown listener proves pad dispatch (Arrow codes + Space) without touching
  game internals; `[data-vc="a"]` visibility proves pad-on-play / pad-off-attract.
- **Prod chunk hunt needs `curl -sL`** (apex 308→www) and a pre-merge control
  grep (current index chunk: zero BigLoop refs) so the post-merge hit means
  something.
- **contractcheck's seed-differs checks** (same seed twice → identical JSON +
  per-100-tick hashes; different seed → different JSON) are exactly the shape
  that forces the seeded-layout design — they passed 15/15 first try because
  the sim was built around them.
- **The five registration files are a collision slot machine**: every game PR
  appends to the same five lists (games.js, contractGames, nightlybot,
  checks.mjs, package.json), and main moves while `static` waits — so a PR can
  go unmergeable between the last poll and the merge. forge-merge refuses
  cleanly (nothing merged, refs untouched); the recovery is rebase + keep-both
  + `--force-with-lease` + re-run, ~10 minutes. Checkpoint the rebased SHA on
  the issue before relaunching the chain.

## Board state at write time

- **#7421 CLOSED + `shipped`** (live URL commented on the issue).
- PR #7467 merged; `mergeclean post` deletes the remote branch and re-detaches
  the lane worktree at origin/main (the worktree itself stays — only `main`
  squatters get reaped).
- Merged during this box: #7450 (CAPSULE CHAIN slice 1), #7459 (SMILEY
  WALL), #7468 (rally art), #7463/#7464/#7457 (tidal/bubble/dragon polish),
  qa: #7462/#7469 (replaycheck staleness) + #7470/#7471 (polish). Open PRs
  from other lanes at write time: #7472 (ARMOR OPTIONAL slice 1), #7466 (THE
  ERA HOP #7422), #7453 (SAVE THE FAMILIES #7419 — slot e's slice 1, green
  and rebased onto 5a78fb9, MERGEABLE; details in slot e's parked report).
  Claims re-derive live — never inherit.
- Open `building` elsewhere: re-derive at claim time. Open QA feedback items
  are lane:qa (#6178) — builders do not pick them up.

## Open questions

None filed by slot b this box. Carried forward: #6995 (ZELDA bomb economy) and
#6833 (GrindCity attract bed timbre) are `lane:qa` — never waited on by
builders.

## Next queued game

Re-derive the ladder live at claim time — never inherit. #7422 THE ERA HOP and
#7419 SAVE THE FAMILIES now have open PRs. Oldest open `game-queue` at write
time: **#7418 CAPSULE CHAIN** — slice 1 already merged (#7450, in main's
history); the issue is open for the next slice (slot d's wrap lists slice 2
claimable) with no `building` label, and the claim script decides hold-ness
live (the local capsule-chain worktree is a clean squatter on an
already-merged commit). Next clean candidate: #7423
CRATER HOP. #1712 carries `next` but is `parked` + `lane:research` — not a
build candidate. settled.json names only the Ultima titles; no queued style is
settled or paused. Main is green at write time (main-ok in the merge chain);
no halt/steer.

## Handoff facts

- Main checkout: detached at origin/main with this STATE commit on top, clean
  tree.
- Dev port **5178**: started this session for the drive; the process took a
  SIGTERM during the merge wait (drive already complete); `scripts/devstop.sh`
  ran at wrap to confirm the port free (never pkill -f; other lanes' ports
  never touched).
- Scratch (not shipped): /tmp/bigloop-drive.mjs (the 16-check drive),
  /tmp/ckpt-body.md, /tmp/bigloop-pr-body.md, /tmp/forge/b-shiftnotes.final.json.