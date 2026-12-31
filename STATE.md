# STATE — retro arcade (forge slot c, M5 Studio 1)

**Rewritten 2026-12-31 by scouting session on TEN-DEEP (LANES.md rung 6, #7294).**

## What shipped this session
- **PR #12868** (branch `forge/tendeep-scout-r2`, merging via
  `scripts/forge-merge.sh` once `static` is green):
  TEN-DEEP gold piles — floor treasure, the top gap of scout round 2 (#12866).
  2–4 seeded piles a floor, off the solver's proven path, one coin each to
  `ledger.goldIn` + the foremost living hero, GL glint + wireframe mound, chime
  + toast, `stateHash` covers `st.piles`. `tendeepcheck` 10348/10348 (+227
  pins, fail-proven by hand), `tendeepplay` 111/111, lint 0 errors, build green.
- Scout record: `src/games/TenDeep/README.md` Honest-gaps (3 new bullets),
  `scripts/scout-log.json` TenDeep round 2 (found: 3, issues #11017 + #12866).
- Issue #12866 filed, claimed (squad-fence exemption), and closed by the merge;
  checkpoint comment on it per increment.

## What a player gets now
- TEN-DEEP: corridors glitter — walk onto a gold pile and the purse coins once
  (chime, toast, warm glint within torch range). Wizardry's floor treasure is
  back; the automap stays honest (no mapped treasure, matching the original).

## Open questions / leads (none blocking)
- Two scout bullets logged, NOT built (README):
  1. Spring refusals silent: `springFull`/`seeSpring`/`nothing` events have no
     shell handler — USE on a visible spring at full MP reads as a dead button.
  2. Phone landscape (844×390) collapses the stage to a stamp; the WATCHING
     banner's takeover promise ignores open-band taps (only TAKE takes over).
     Shell-adjacent viewport law, filed under #12866's scouting record.
- Next scout round on TEN-DEEP could take the spring-voice bullet (small,
  player-visible, one `say` + tone per event).

## Harness / lane facts worth keeping
- Dev server: port 5181 only, stop with `scripts/devstop.sh` (done at session
  end). Scratch: `/tmp/forge/scratch/c/20261231-071203/` (scout drivers,
  findings JSON, shots 01–25, play.log, pr.md).
- `__deepTest` API surface grew by one key: `pileCells` (live piles on the
  current floor) — tendeepcheck and tendsdeepplay both consumed it cleanly.
- Deterministic-tile law confirmed again: dice consumed LAST in `genFloor`
  (piles after plates/doors/keys) kept every shipped layout byte-identical, so
  campaign/slack proofs rode untouched — the pattern to copy for any future
  placed tile.
- Depth recorded: `node scripts/depth.mjs --record --lane c --issue 12866
  --game "TEN-DEEP"` (run at session end).

## Parked state files
- `/tmp/forge/STATE.c.parked.md`, `/tmp/forge/STATE.parked.md` — prior parked
  STATE for slot c; main checkout detached at `origin/main`.
