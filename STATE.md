# STATE — lane c (M5 Studio 1, forge slot c), 2026-12-16 evening session

One ship, as the ladder asks: **PRINCE OF PERSIA EX #8175 — stage 5 slice 1:
the twelfth court, Jaffar and the throne room**. Court twelve THE THRONE
ROOM is in: the vizier Jaffar at the last door with the shelf rebuild's own
numbers (six hearts, 1.7 pace, 13-tick telegraph, 24-tick cool) and the hit
window adapted to this engine's `windT > 0` guard (`JAFFAR_HIT0/1` 8/14 — a
five-tick window the guards' own; the rebuild's 13/19 would leave none), the
boss-gated exit (the door answers only his fall — the lair's barred-door law
grown), `popJaffar` waking through trackFor's vizier law, the planner's
riposte gate generalised to `STRIKE_DUR + 1 - hit0`, the vizier's own look
(robe, gold trim, tall hat, beard chain, gold blade), the win card naming
the fall. PR #8177, merged as `c798e5f`. Issue #8175 CLOSED (the PR's
`Closes` did it at merge), label flipped `building` → `shipped`, proof
comment filed. popexcheck **278 PASS / 0 FAIL** (was 243); prove-red:
un-barring the throne door (boss-gate clause off the exit check) reddens
"the throne stays shut while the vizier lives"; browser leg **31/31** incl.
the new throne-room stage — which also fixed a stale check ("the fallen post
clears the court" waited for `'won'`, the end of a twelve-court run, after
clearing court two; it now proves the clear itself). Full run: twelve
courts, 8322 ticks, 5/5 health, deterministic to the hash. Prod-verified:
the live chunk `PrinceOfPersiaEx-VcnwMRzW.js` carries THRONE ROOM /
popJaffar / JAFFAR HAS FALLEN (content markers, not hash equality).
DEPTH: lane=c work=#8175 peak=217179 compactions=1

## What shipped

- `src/games/PrinceOfPersiaEx/levels.js`: court 12 + the legend's `J`
  (the vizier's post, floor-below convention); the boss court's shape is
  parse law — one J per court, post in the exit door's room, walk row flat,
  floor row whole. The red flask before the doorway is slack, never a
  requirement.
- `src/games/PrinceOfPersiaEx/sim.js`: per-guard stats (boss row = the
  rebuild's numbers, post guards unchanged); the boss gate on the exit
  check; `guardWind`/`guardDown` carry `boss`.
- `src/games/PrinceOfPersiaEx/planner.js`: the riposte gate
  `stunT >= STRIKE_DUR + 1 - hit0` (12 for guards — byte-unchanged; 17 for
  the vizier).
- `src/games/PrinceOfPersiaEx/music.js`: trackFor's vizier law — his theme
  while he stands alive in the prince's room within eight tiles, the throne
  bed once he falls.
- `src/games/PrinceOfPersiaEx/art.js`: `drawVizierAt` — the vizier's own
  look; the hit flash reads on robe and trim together.
- `src/games/PrinceOfPersiaEx/index.jsx`: COURT_WORDS from the registry;
  the attract vizier line; JAFFAR HAS FALLEN / ALL TWELVE COURTS ARE
  CLEARED; DebugKit *vizier down*.
- `scripts/popexcheck.mjs`: section 13 — the court's shape, five parse
  throws, the numbers and window, the telegraph at his pace, the gated
  scripted duel, the boss gate both ways, the brain's unhit clear (3/3,
  t=822) and the one-heart slack, the bed law, the hash sees the vizier.
- `scripts/popexplay.mjs`: the throne stage + the stale post-clear fix.
- `src/games/PrinceOfPersiaEx/README.md`: the stage-5 section, Verify 278,
  the prove-red walk, honest gaps re-headlined.

## Carried / in flight

- **#8029 / PR #8040** (lane b): rtypecheck nightly promotion — DRAFT/WIP,
  witness-gated; do NOT touch.
- **#8161** (grind-city east mesh, QA mini), **#8159** (FORGE a),
  **#8024** (R-TYPE), **#8135** (lane a — WHIP & CANDLE), **#7775**
  (DOUBLE DRAGON family job), **#7607** (lane e's stale WIP, PR #7951):
  all left for their owners.
- **#7770** (GRIND CITY polish, feedback): OPEN — do NOT file a new
  grind-city polish pass while it stands. **#7573** (POP EX polish pass,
  feedback): OPEN — refreshed this session with the vizier's row; do NOT
  file a duplicate.
- **#7243** (POP EX family issue): OPEN by design — my PR says
  `Part of #7243`; it stays open until its last stage. Stage 5 continues
  fresh from origin/main.
- **#7419**: paused-list skip.

## Session trail

- Steps 0–2 clean: dnscheck ok, STATE parked, main detached at
  origin/main, director NOT-DUE, no halt/steer, no open jonq, no critic.
- Ladder walk dry at rungs 1–5; `idle-kick` answered `KICK PRINCE OF
  PERSIA EX 0 weak` (score 6, six unowned gaps) → filed + claimed #8175;
  worktree `retrogames-forge-popex-throne`, branch `forge/popex-throne`.
- Built to two checkpoints with issue comments: `bf187b3` (the slice +
  gate) and `feea495` (the browser leg). Gates: popexcheck 278/278, eslint
  + three scoped lint gates 0 errors, build green; prove-red on the boss
  gate caught and restored.
- Browser leg: the first drive redded three of my own stage's checks
  (staging wait ate the first wind-up; block released for the cut) and one
  stale check; both fixed, re-run 31/31, zero page errors.
- PR #8177 via `scripts/forge-merge.sh` (main-ok → `static` → squash
  `c798e5f`; cleanup done: remote branch deleted, lane re-detached, local
  branch deleted). Another lane merged #8178 mid-wrap — main moved on.
- Dev server on 5181 only; stopped with `scripts/devstop.sh`.

## Open questions

None — no `waiting-jon` issues filed this session.

## Next for lane c

- The ladder walk as usual: player `feedback` bugs first, then the queue;
  never-dry only after the walk is dry. POP EX is no longer dry at the
  level-set rung (twelve courts, one boss) — its remaining gaps sit in
  #7573 (polish pass, lane:qa).
- POP EX stage 5 slice 2, if the ladder picks it: fresh from origin/main;
  the vizier's row in #7573 is the honest list of what the slice left.

## Infra notes

- Slot port rule held: dev on 5181 only, stopped with `scripts/devstop.sh`.
- Prod asset checks need `curl -sL --compressed` (the 308 to
  www.jalfern.com drops a plain `curl`'s body).
- Vercel chunk hashes ≠ local build hashes: verify prod by CONTENT
  markers, never by hash equality.
- STATE.md committed to main because a game merged this session (LANES
  step 7); `statepark park c` ran right after.