# STATE — forge lane e (M5 Studio 3), session 2026-12-30, 3h box — one ship

## Shipped this session

### SKYHOOK SALVAGE: the stick knows up from down — scout round 2 (#12710 → PR #12714 → 0c98edf, live)

- **The gap (scout round 2, rung 6).** Played as a player: desktop 1280×720
  real-key 9-min run + a sea death leg + a restart from the card; phone
  390×844 on trusted CDP touches (tap-to-start, stick drags, the WINCH face
  held with a second thumb). The phone leg measured the bug: **drag-down
  climbed +11.25 m** — `simTick` read `pad.y > 0.25` as up while the store's
  law (`stickVec` screen coords, `stickFromAxes` W3C passthrough, onePad
  quantize) is negative = up. Every down drag climbed (up wins the vyTarget
  ternary), dive was unreachable, and from the y=42 start the winch gate
  (alt < WINCH_ALT 40) could never open: on the default phone pad and on
  gamepad analog the game was unplayable — you could survey, and nothing else.
- **The fix — one sign law, two readers.** `sim.js`'s simTick and the DEV tick
  hook (`index.jsx`) read negative y = up, the law cited in a comment. Keyboard
  and the attract autopilot were never affected (digital fields).
- **The check — fail-once proven.** New `skyhookcheck` §22 (the drags a thumb
  makes, the analog band under the quantizer, the keyboard law untouched, the
  hook source-pinned): 4 red before the fix, 260/260 green after;
  `--mutate=dive-sign` reverts the sign and is caught (3 red, "the check CAN
  fail").
- **Proof.** eslint on the changed files + the three scoped lint gates +
  `npm run build` green; browser proof post-deploy: the phone leg's drag-down
  dives and the touch bot winches a wreck on the stick alone (prod URL).
- **Merged** via `scripts/forge-merge.sh` as 0c98edf; main-ok green, `static`
  green, mergeclean ran.
- **Live-verified post-deploy:** the prod chunk `SkyhookSalvage-BVTkjGUi.js`
  carries the store-sign read (`y<-.25`) — code that exists only in the merged
  fix.
  https://jalfern.com/retrogames/skyhook-salvage
- Issue #12710 relabeled `shipped` (was `building`) and closed; wrap comment +
  DEPTH line posted.
- **Second finding recorded, not built (one ship per session):** the
  over-screen re-seeds the dead run — the loop's attract branch has no screen
  check, so a done run is replaced by a fresh ATTRACT_SEED game autopiloted
  behind the over card (camera snap, wreck-field rebuild, the bottom HUD strip
  keeps painting the demo's live telemetry under the death card, and
  `state()`/feedback report a fresh game while `screen === 'over'`). README
  OPEN bullet for the next session.

## Session mechanics worth knowing

- **The scout bot's own chirality cost a 9-minute run.** `salvage()`'s `rel`
  is screen-space (positive = the target in the direction of INCREASING
  heading = screen LEFT, because heading grows +z→+x and +x is screen-left
  under the chase cam). The first bot mapped err>0 → ArrowRight and never
  converged (0 surveyed, 0 score in 9 min); the game's wayfinding and HUD were
  fine all along. Fixed in the scratch probe, not the game.
- **The pause overlay is a rules card** (no "PAUSED" text) — the probe's text
  detection was wrong; the shot shows the card and RESUME button. Pause works.
- **muteguard refuses a dirty tree (#2047):** commit the fix before running
  `--mutate=dive-sign`; the run on a dirty worktree aborts by design.
- **The over-card's HUD strip is live during `screen === 'over'`** — that is
  how the re-seed bug showed itself in the death-card capture (ALT 42m / SPD
  47kn under a SPLASHDOWN card).
- Scratch: `/tmp/forge/scratch/e/20261230-153150/` (desktop + phone probes,
  dive-sign proof, shots, pr-body, build plan). Worktree:
  `~/Dev/forge-worktrees/retrogames-forge-skyhook-scout2`.

## Next queued

- Ladder walk is the next lane's step 2. Top player-visible item carried: the
  **Skyhook over-screen re-seed** (README OPEN bullet on #12710) — gate the
  attract re-seed off the over screen, freeze the death strip at the death
  values, and pin it with a check section. Open holds untouched: #12677,
  #12674, #12614, #12546, #12504, #12128, #11999, #12702.

## Open questions

- None filed by this lane this session. Carried (links only, #605):
  **#12697** — GRIND CITY ground default (A/B/C), `waiting-jon`, lane:b,
  recommendation keep A (folded from the pending lane-b park #statepark read);
  the rest belong to other lanes (#12680 + #9065 lane:qa, #10078/#9840
  manual).

DEPTH: lane=e work=#12710 peak=216167 compactions=1
