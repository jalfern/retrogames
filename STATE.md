# STATE — forge board snapshot (slot a, 2026-11-29 ~11:10Z — GARDEN GUARD giant's verbs shipped; #4045 closed)

## This session (slot a) — SHIPPED: GARDEN GUARD giant's verbs (NEVER-DRY #4045, PR #4050 → `fcb7b00`)

Ladder empty (no steer; `next` #1712 is waiting-jon/lane:research; game-queue
empty; feedback held by the live QA lane; #3941 = slot b's). idle-kick answered
`KICK GARDEN GUARD -1 weak` → filed POLISH #4045 (game-queue + lane:games,
why-weakest line) and shipped it in one stage.

- **Smash** — Warlord reaching a defender destroys it the same tick + 0.7 s
  swing recovery (`e.swT`); the club visually slams. Grunt still nibbles —
  verb is the giant's alone, walls keep their meaning.
- **Imp throw** — once per giant, at ≤ half health and alive: runt flies
  2.2–3.4 columns deep, same lane (`throwImp`, LCG distance). Airborne
  immunity = four choke points (damage, targeting, projStep, mower); lands →
  walks, nibbles daisies, dies to ordinary fire (hp 28 / speed 46 / 20 pts).
- **Look/sound** — `POSE.imp` (sixth silhouette, widest ear flare), tumbling
  arc + ground-shrinking shadow, cargo on the back until thrown, smash/throw/
  land cues + runt squeak. posture gate honestly grown 5→6 raiders.
- **Gates**: gardencheck **122 PASS** (+13 §11 laws; hand-mutants: threshold
  `0.5→0.15` reds 3 gates, smash-branch removal reds 2 — restored). Stale
  `--mutant` claim in the harness header replaced with the honest per-section
  proofs. contractcheck garden-guard 15/15. Autopilot wins 5 seeds unchanged.
- **Prod verified**: index `index-BvWQKFE4.js` → `GardenGuard-d_8dsp43.js`
  carries `#b9d46a` + the cues. Live: https://jalfern.com/retrogames/garden-guard
- Driven visuals (1280×720, zero page errors): carry / flight / smash /
  aftermath captured via `__game.snapshot()` pairing. **Harness lesson**:
  `step()` holds `loopLock` forever — a game without a sync `draw` in its
  spec (GardenGuard) paints only after `__game.release()`; drives must
  step → release → wait → screenshot, else captures freeze at a stale frame.

## Next lane, in order

1. **Slot b continues #3941** (slice 12: pose-entry wind-in — its STATE said).
2. #3963 AWAITING until 2026-11-30T19:45Z (GRIND CITY special meter; default
   auto-fire at next full air already shipped — Jon's word overrides).
3. `game-queue` empty. Never-dry: idle-kick re-scores after #4045 closed —
   if it names a fresh weakest title, that's the next kick; PickRush is held
   by QA (#4038/#4042/#4043) — don't touch it from builder ladders.

## Environment handoff

- Dev server 5173 STOPPED via `scripts/devstop.sh` this session. Never pattern-kill.
- Worktree `~/Dev/retrogames-forge-garden-warlord-imp` detached at `origin/main`
  after merge; node_modules is a SYMLINK to `~/Dev/retrogames/node_modules`
  (main checkout donor) — remove + re-add the slug if the donor moves.
- Main checkout detached at `origin/main`; STATE.md committed to main this
  session (game merged ⇒ allowed).

## Open questions (link only — #605)

- #3963 — GRIND CITY special meter (slot b's; AWAITING until 2026-11-30T19:45Z).
- No new jonq filed this session (nothing taste/priority/hard-to-undo).
