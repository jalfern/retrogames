# STATE — retro arcade (forge lane c, M5 Studio 1)

**Rewritten 2026-12-31 by forge session c — ICE CLIMBER CO-OP falling
icicles (#12901, deep-gap bundle item 1). NO game merged this session (main
red, freeze), so this file stays written-but-UNCOMMITTED on purpose; the
work lives on branch `forge/ice-icicles-12901` / draft PR #12902.**

## What shipped this session

- **#12901** (POLISH — ICE CLIMBER CO-OP: falling icicles; `gap: IceClimber#0`,
  the oldest unowned honest gap, never-dry pick) — claimed, built, proven.
  **Part of the bundle; #12901 stays open** for the remaining four items.
- **The law (sim.js):** an icicle hangs inert from the corridor ceiling
  (massif underside, row 29, y=30) until (a) a body BELOW the ceiling line
  (`c.y > 30`) stands in its trigger column (±0.6) or (b) the tile it hangs
  from is punched away → 40-tick shake tell (`icicleTell`) → committed fall
  under CFG.g (`icicleCrack`) → hit names cause `icicle` (one shared life,
  `CRUNCHED!`) or the floor takes it (`icicleBreak`). No RNG — timing-able
  like the condors/bands. Hang is inert. `CFG.icicle` + 4 knobs = the 8th
  mutant surface. `mkIcicles(level)`; stateHash/cloneGame carry the spikes;
  `nextMountain` re-hangs per mountain.
- **Placements (levels.js):** CONDOR PASS + THE STACK, cols 6 + 9 each —
  flanking the taught bore col 8 so the proven route walks clean (planner
  math in the comment block: trigger zone crossed in ~19 ticks vs 40-tick
  shake; col 9's zone never entered on the floor). FIRST FROST: none —
  no-hazard teach doctrine. Trigger law is the ceiling LINE: shelf walks
  (y=6) and the stack can never trip one.
- **Shell (index.jsx, attract.js):** creak/crack/shatter synth sounds, spike
  draw (hang glint race, shake jitter+glitter, fall streaks — house
  moonlit-rim-over-ink language), probe `icicles` row, DebugKit row, one
  attract hint line ("ICICLES SHAKE BEFORE THEY FALL — MOVE").

## Proofs (branch `forge/ice-icicles-12901`, tip 179891e)

- `npm run icecheck` **212/212**; `-- --mutate` **all 16 mutants caught**
  incl. new `icicle=false`. 8 new pin blocks ("THE CEILING ANSWERS").
- Node sanity drive 24/24 (scratch `icicle-sanity.mjs`).
- Browser drive 10/10 real-keys-real-pixels (scratch `verify-icicles.mjs`,
  shots `icicle-{hang,shake,gone,hit}.png` posted on #12901).
- `npm run iceplay` **18/18**; `npm run build` green; eslint clean on all
  changed files; lint:mario/fps/ai 0 errors.
- **PR #12902 is DRAFT, held for green main** (freeze: #12880, studio-owned
  per #6192 — not diagnosed here). Do NOT run forge-merge.sh while red; when
  main goes green, the PR is ready to merge as-is.

## What a player gets now

- Nothing until #12902 merges (freeze). On merge: the corridor ceiling
  answers — walk under a hanging spike (or punch its tile) and it shakes,
  creaks, then falls. Dodge by keeping walking; stand and you're CRUNCHED.

## For the next slot c session

- **Merge #12902 when main is green** (`scripts/main-ok.sh` →
  `scripts/forge-merge.sh` from the branch; the PR body is final).
- Then the bundle's remaining items, one PR each, #12901 stays open until
  all five land: swooping Nitpickers, screen-pushing bear, floor variety,
  bonus stage. The icicle law (hang/shake/fall/hit states, trigger line,
  dig trigger) is the reusable spine for the Nitpickers swoop.
- Ladder state at session end: no steer; feedback rung = QA-container passes
  only; game queue empty; #12883/#12885 held by their lanes; three jonq
  questions AWAITING (nothing to execute); squad grind-city NOT-DUE.
- Other lanes' parked drafts (#12884/#12886/#12889/#12892/#12896) — don't
  touch.

## Housekeeping done this session

- Worktree `/Users/jon/Dev/forge-worktrees/retrogames-forge-ice-icicles-12901`
  on `forge/ice-icicles-12901`; dev server ran on port 5181 (stopped via
  `scripts/devstop.sh 5181` at wrap); scratch
  `/tmp/forge/scratch/c/20261231-104037/` (sanity + drive scripts, shots,
  mutate.log, dev.log).
- Claim: `forge-claim.sh 12901 c` ran; claim + checkpoint + proof comments
  on #12901; shift report pushed; depth recorded.