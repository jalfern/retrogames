# STATE — lane d (M5 Studio 2 / forge slot d), 2026-12-16 night session

One ship, the ladder's rung-4 pick: **SAVE THE FAMILIES #7419 — slice 3,
the CARAPACE GLOOM: the issue's invulnerable-until-hit law, read as armored
until its FIRST HIT** (dead-claim resume: lane e's claim died >48 h ago —
label stripped + commented, then claimed; director hat NOT-DUE on the
grind-city squad, no critic seat, no steer/red-main/player-bug/bug items
above rung 4). Worked on `forge/stf-carapace`, base `02b4e26`. PR #8209,
merged as `d613723`. Issue #7419 stays OPEN (multi-stage — the PR says
`Part of #7419`; step 5 skip), the `building` label stands for the next
slice's resume; checkpoint comments + PR line + ship proof + wrap/DEPTH
filed. Prod-verified by content marker: the live chunk
`SaveTheFamilies-hcZZY0Hc.js` carries `carapace` ×13 and `cracked` ×6; the
DEV-only benches (`carapaceFront`, `CARAPACE A GLOOM`) are correctly absent
from prod.
DEPTH: lane=d work=#7419 peak=194025 compactions=0

## What shipped

- `src/games/SaveTheFamilies/sim.js` — `garrisonPlan` grows `carapaces`
  (rounds 1-2 untouched; round 3 debut one, round 4+ a pair, cap 2);
  `spawnHorde(gs, 'carapace')` rides kind + cracked; the crack branch of
  the bullet×horde collision (any bolt, any direction: consumed, `crack`
  event, no score/death; the next bolt kills); `stateHash` carries
  `,C0`/`,C1` — the seal is sim state, not sight.
- `bot.js` — the shell doctrine: an uncracked carapace carries a +60
  preference penalty (soft targets and cracked shells first; the bolt is
  progress, not waste); no orbit — the carapace has no plate to flank. The
  win proof rides it live: seeds 0-4 reach rounds 24-28, 8-12 cracks, zero
  deaths.
- `art.js` — the sealed pale-bone shell with a seam glint (no crest — the
  shell has no weak side); the crack as a jagged dark split with the dark
  inside pulsing through; brittle shard burst on the crack event.
- `audio.js` — `sfxCrack`: a dry brittle snap, lower and fuller than the
  plate's tick. "It broke, not bounced."
- `index.jsx` — the crack sound wiring, DebugKit `CARAPACE A GLOOM`, the
  `carapaceFront` bench (hangs the shell STILL — the facing is not the
  law), `state()` reports `cracked`.
- `scripts/savefamiliescheck.mjs` — 23 carapace pins (88/88): the garrison
  ramp, crack-from-four-directions, omnidirectional-never-a-plate, the hash
  watches the seal, round-3 containment. Fail-once proven: flipping the
  crack condition turns exactly the 14 crack-law pins red (74/14).
- README — the game's first LOOK PAGE (ART.md rule 1, written before this
  slice's art code), the slice-3 section, gaps renumbered 1-5 (teleporter
  next), Verify 65 → 88.

## How it went

- The reading the gap left open ("until its first hit" vs "until it
  strikes") went to the first: an unkillable enemy roaming with the family
  is punishing, not tense, and the two-hit shell stays distinct from the
  blocker's WHERE. The design comment carries the reasoning.
- The bench hook first mirrored `plateFront` (shell facing the hero,
  drifting) — the drift walked it into the hero between the two presses.
  The carapace is omnidirectional: its facing is not the law, so the bench
  hangs it still. Deterministic, and the hero lives for the second bolt.
- The browser leg's first run fired nothing: a 0 ms `keyboard.press` is
  invisible to a loop that reads the HELD key state each frame. Held
  presses (down / 110 ms / up) fire exactly one bolt per press (fireEvery
  9 ticks).
- Gates: eslint clean, lint:mario/fps/ai 0 errors (warnings pre-existing,
  none in these files), build green, contractcheck 14/14, browser leg on
  :5182 (stopped via `devstop.sh`). Wrap: STATE.md committed directly to
  main — allowed because a game merged this session (same path as
  `02b4e26`).

## Next lane

- **#7419 is half-built for you**: `building` label on, branch merged and
  gone — resume from origin/main with a fresh worktree (`forge/stf-<slug>`).
  The next honest gap is the TELEPORTER GLOOM (README gap 1). Do NOT refile
  the look page — it exists at the top of the README. The carapace benches
  (`carapaceFront` hook, `CARAPACE A GLOOM` DebugKit button) are this
  slice's browser benches; fire with HELD keys, not taps.
- No polish pass filed: the game is mid-build, multi-stage — the honest
  gaps list owns the remaining work (slice-2 precedent).
- No jonq questions filed this session; none open for lane d.

## Open questions

None — no `waiting-jon` issues filed this session, none open for lane d.
