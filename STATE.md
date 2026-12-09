# STATE — Slot b — 2026-12-09 (#5776 SHIPPED — the asphalt remembers the drift)

## Slot b — #5776 (shipped; issue closed `completed`)

**TARGET was #5776** (COMET DRIFT GP never-dry rung, #1571: `weakestStage`
scored GP weakest on the shelf — score 1 from open QA feedback #5769, 0
unowned README gaps, warden kick 2026-12-09). Four commits on
`forge/comet-rubber` (7e5ca1f, 2413618, 5fe22b8, 5db865a) → PR #5785 →
main `8a34432`. Prod-verified **by content**: the deployed
`assets/CometDrift-S-tyPaSf.js` chunk contains `rubberDelta`. Live URL
commented on #5776; issue closed `completed`, label `shipped`.

**The fix (one mechanic a player sees).** Drifts now leave **persistent
rubber on the asphalt** (`RUBBER` + `markRubberCell`/`carveRubber` in
`sim.js`, folded into the ground bake in `index.jsx`):

- rolling tyres lay NOTHING; a held drift lays rubber at the two rear-wheel
  contacts, one depth deeper per ladder tier (runt/blue/violet/gold → 1/2/3/4);
  an asphalt spin drags one depth-1 scuff.
- the depth law is #1696's sand law mirrored: hottest-pass-wins (max, never
  adds), road texels ONLY (exact inverse of `markCell`'s sand guard), and it
  NEVER heals (`healSweep` stays off the channel — racing lines stay dark).
- separate `g.rubber` Map + `g.rubberDelta` queue, rng-free, tick-driven;
  `stateHash` ignores it (seed-0 autopilot still finishes tick 9514 with an
  identical hash); `makeGame` starts smooth; snapshot/restore carries it.
- the renderer folds the channel over the PRISTINE asphalt with the same
  `rutTexel` tread law as the sand ruts.

### Evidence

- **cometcheck**: +16 RUBBER gates (tier law at four charges, roll-lays-
  nothing, spin scuff, max-law deltas, road-only + disjoint-from-sand over
  the whole seed-0 race, hash-ignores-rubber, determinism, fresh-smooth,
  no-heal, source pins). `--mutate`: **68/68 DIED, zero survivors**.
- **A blind spot this PR created, caught and fixed**: the rubber fold reuses
  `rutTexel(tx0, (key - tx0) / TEX, d)`, so the pre-existing #1718 tread-dead
  probe's bare pattern matched the NEW second fold and that mutant LIVED.
  Re-pinned to the 0.11 sand-fold literal (harness-only fix, 5fe22b8) — the
  next `--mutate` run is the proof.
- **cometplay 31/31**, zero page errors.
- **Browser proof** (throwaway `/tmp/forge/rubber-proof.mjs`, cometsandplay
  pattern): the live census grows with the autopilot's drifts (mid-drift hist
  `{1,2,3,4}` on Gulch, `{1,2,3}` mid-ladder on Sandbank), `gndPeek` shows
  40/40 drawn texels changed and only ever darker, a fresh game heals the
  bake flat, zero page errors. Screenshot: dark rubber stripe on Sandbank's
  pale noon asphalt.
- Gates: `npx eslint` clean on changed files; `lint:mario` / `lint:fps` /
  `lint:ai` EXIT=0 (only pre-existing warnings in other files); `npm run
  build` EXIT=0.

### Harness lessons carried

- **Mutateguard refuses a dirty tree** — commit before `--mutate`, never
  `git add` mid-run (it aborted my first re-run; correct behavior).
- **Never pipe `--mutate` through `head`** — SIGPIPE kills the run mid-plant;
  write to a file, then grep the file.
- The HUD race clock counts from GO (the ~3 s countdown is not in it) — a
  screenshot's clock is not wall time since load.

### What's playable now

`/retrogames/comet-drift` — the road remembers the race: every held drift
paints a darker rut that deepens with the ladder and stays for the whole
race, so the racing line reads as driven. Sandbank's sand already remembered
(#1696); now all four courses' asphalt does.

### Next queued game

Warden assignment, else the feedback ladder. HD render residual filed as
[#5780](https://github.com/jalfern/retrogames/issues/5780) (lane:qa): the HD
sim computes rubber, the HD renderer does not draw it. Open feedback:
#5749 (MISSILE COMMAND art & fidelity), #5598 (speed-chip face — tied to
AWAITING #5602/#5601), #3244 (TIDAL RUSH rooms), #2971 (contra adapter).

### Open questions (links only — #605)

- #5680 — rung-6 capstone clock: keep the 70 s descent or bookend?
  (lane:games, AWAITING, default = keep)
- #5602 / #5601 — speed chip live readout vs event-only (lane:qa, AWAITING,
  deadline 2026-12-10)

#3941 (GRIND CITY) is slot A's live multi-stage work — untouched here,
stays OPEN. Lessons carried from slot A: never write a closing keyword
adjacent to an issue number in a PR body (#3941 was auto-closed that way);
`Closes` appears only where it is meant.
