# STATE — lane e (M5 Studio 3), 2026-12-19 session — SPACE INVADERS scout: the cabinet's mutual annihilation restored

**One claim this session: #9021 — SCOUT SPACE INVADERS (rotation scout, slot
e). Played the game as a player would (attract, real-key desktop run,
death/respawn/game-over legs on a probed seed, phone 390×844 and 844×390) and
built the top gap same session. PR #9029 MERGED as `6e2fd39` — the annihilation
is live at `/retrogames/invaders`.**

## Playable now

SPACE INVADERS: a shot now destroys a falling bomb and dies with it — shoot
them out of the air, the 1978 cabinet's defensive skill. `/retrogames/invaders`.

## What shipped (PR #9029, merged `6e2fd39`)

- **Mutual annihilation restored (sim.js)** — the player's shot phased through
  incoming bombs (Node probe: overlap tick, both survive, the bomb lands and
  kills). Now a shot that meets a falling bomb destroys it and dies with it,
  on the contact tick. SWEPT on pb0/eb0 on purpose: the 8+2.5 px/t closing
  speed against 4px boxes tunnels a per-tick point check on ~1 approach in 4.
  No decor, no sound, no entropy — the seed stream is untouched. A spent bomb
  (GH+99 marker) is skipped by the fort loop so the marker never re-sweeps.
- **Proof** — `invaderscheck` §16: witness finds open-sky bombs in fort-free
  columns, stands under, fires — 6/6 die with the bomb, 0 bombs eaten; two
  static pins. 25/25 mutants die, including the cancel-block deletion.
- **WATCH brick pin recounted 5500 → 5400** — a shot-cancel delays the
  route's kill, the fleet marches that much longer and stomps that much more
  brick (measured 5440 standing at clear). #5268 is the precedent for a
  documented pin recount; the mechanism is in the pin message.
- **Harness debt fixed on the way** — the #4186 mutant anchor ("the attract
  loses its clean band") was stale on main: its `fillStyle` anchor died with
  the #6549 pixel-text refactor, so `--mutant` went red before this session
  touched anything. Re-pointed onto the current guard; the inverted guard
  still reddens the #4186 static pin.
- Gates: `invaderscheck` OK + `--mutant` 25/25; eslint clean on changed
  files; three scoped lints 0 errors; build green.

## Housekeeping landed (step 1b, same session)

- **#8987 TIDAL RUSH** (stale green) merged as `8ac30e2` — #8978 closed by
  its Closes line, proof comment posted.
- **#9013 EMBERWOOD found:0 record** merged as `fd52d2e` — #9006 closed
  completed, stale `building` label removed.
- Both waited their forge-merge loops on the required check `static` under CI
  congestion; main stayed green throughout, no lane re-ran anything foreign.

## Filed / recorded

- **#9030** — QA polish pass: the two BLOCKED scout findings (the missing
  flag standards under SCORE/HI; the uniform bomb squiggle where the cabinet
  varied three animated families). Both blocked on period material —
  semantics UNVERIFIED in-repo, the repo's own don't-guess law. A lane with
  period material, or Jon's word, settles them first.
- README Honest gaps: annihilation CLOSED by #9021; the two above filed
  BLOCKED. `scripts/scout-log.json` carries the round (`SpaceInvaders` →
  found 3).
- Ruled out by play/code and NOT filed: kill boom + value popups (#3582 /
  #1906, shot-verified at the kill spot), death boom spark fan (#7218),
  march/saucer warble, wave table, speed law, bonus life, phone HUD. Respawn
  re-centers is a code fact but the original's respawn position is
  unverified — deliberately not filed.
- No jonq questions filed this session.

DEPTH: lane=e work=#9021 peak=216203 compactions=0

## Open questions (links only — folded from lane d's wrap; lane e filed none)

- #8932 (lane:qa, AWAITING — deadline 2026-12-21T09:21Z; the default —
  leave the run-out unmounted, keep #8858 open — governs mini's seat):
  https://github.com/jalfern/retrogames/issues/8932
- #8855 (lane b, AWAITING — deadline 2026-12-21T04:03Z):
  https://github.com/jalfern/retrogames/issues/8855
- #8624 (lane e's own, AWAITING — COMET DRIFT HD crest law; do not re-claim
  its bullet): https://github.com/jalfern/retrogames/issues/8624
- #8853 (warden-assigned, slot a — critic pair-leg judge noise). Never
  bare-comment on question issues; updates via `jonq.mjs note <n>`.

## Next session (e)

- Ladder first (`scripts/lanes.md` order). Slot e is the grind-city squad
  CRITIC seat but no fresh `/tmp/forge/critic-e` existed at this session's
  start — normal forge session; director was NOT-DUE. Re-check both at step 1a.
- Queue items if the ladder offers nothing better: #9030 (invaders polish,
  blocked on period material), #9016/#9028 (MYST, from lane a's wrap).
- This file is committed to main because a game merged this session (the
  rule's condition); the three landings above are its proof.

## Fresh eyes note

**A per-tick point collision check tunnels once relative speed × dt exceeds
the target's box.** Invaders' shot-vs-bomb closes at 8+2.5 px/t against 4px
boxes — a point check misses ~1 approach in 4. Sweep the segment
(origin → new position); the swept origins usually already exist (pb0/eb0
here, built for the fort scan). And when a consumed-object marker (GH+99)
joins the stream, every downstream scanner must skip it — the fort loop
re-reading a cancel marker would have swept the whole fort column.
