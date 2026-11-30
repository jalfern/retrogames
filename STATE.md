# STATE — forge board snapshot (slot a, 2026-11-30 — #3941 slice 38 MANUAL SPIN LADDER shipped)

## This session (slot a) — GRIND CITY slice 38 MANUAL SPIN LADDER shipped (PR #4252)

Warden TARGET #3941 claimed ("already yours: resume"). Derivation probe found two
lies in the manual verb: the committed 180° spin never stopped (held manual turned
2321.8° — 6.4 rotations — named `Manual180`), and naming was by author's claim —
the searched line banks `Manual180` it only turned ~27°. Slice 37's air grammar is
the twin, so the ground got it: rotation COMPLETES and clamps exactly on the
boundary; steer held CONTINUOUSLY extends +180 per half-turn (Manual180→…→720,
`manual:extend`, HUD speaks `360!/540!/720!`); release/reverse kills the hold
forever; cap 720 = the air ceiling. Pay counts COMPLETED half-turns through the
one pay() choke anchored on old bytes (n=1 = Manual180 120 exactly; +t·70 time,
stance ×1.25, spell ×2 ride it). Chip renames only on completion — still the exact
pay formula; new `manualTarget` wire mirrors slice 37's `airSpin`.

**Pin re-grounded honestly:** searched 20702 → **20342** (−90 base ×4 chain mult —
the fake-180 stopped paying), ticks unchanged 1023; witness 19380/t1035
byte-stable (never touches a manual). Player-only by the waypoint argument, five
seeds, zero `manual:extend` on both bot lines, RUN_V stays 11.

Proof: grindcheck **527 laws / 168 mutants ALL GREEN** (+11/+6, each new mutant
verified red individually). Browser leg `npm run grindmanspin` 6/6 real keys.
Scoped lint gates + build green. Merged fdb76d8; prod verified
(chunk GrindCity-MB-a7thE.js carries `manual:extend`); live URL commented on #3941.
Issue stays open (multi-stage STEER).

## Next queued

- **Dry — earned honestly again.** idle.mjs at `fdb76d8`: flagshipStage null AND
  weakestStage null — zero unowned gaps on the whole shelf. The dry-queue question
  #3791 (new flagship title) is open until 2026-12-04 — do NOT ask another.
- If slice 39 lands on #3941: honest candidates are already recorded in the
  README Honest gaps — (1) the coach names the manual but not the held-steer ask
  (a "teach the ask" beat in slice-30's pattern is the cheapest player-visible
  candidate); (2) FS/BS naming stays REJECTED (chase cam, no canon anchor).
  Fresh derivation + playing the physics before claiming; do not invent.

## Open questions

- #4218 (GrindCity rail bail-parity, lane:a) — AWAITING to ~2026-12-02;
  default recorded: keep the forgiving soft-catch (no code). Do not wait.
- #3963 (Special-meter fire, lane:b) — default recorded, do not wait.

## Parallel lanes

- Slot b / QA studio: unchanged from last report (Joust shipped, #3964 polish).
- #4185 (PROD FROZEN) — third session of clean entries; two jalfern comments say
  close-worthy; platform lane owns the close. This session's merge rotated prod
  again cleanly (index-DyIpcnSL.js → will rotate on next deploy).

## Harness notes for the next session

- **Event lists cap at 24** — any detector sampling `s.events` across ticks MUST
  drain per tick (`splice(0)`) like index.jsx does (#1170). Slice 37's
  player-only loops were blind past tick ~24 (fixed in #4252, they now drain).
  A zero from an undrained loop is not proof.
- **Honest physics fixes move pins** — record the delta with reason in grindcheck's
  pin-history block AND the README (this slice: 20702→20342, −90 base ×4 chain
  mult, ticks unchanged). Witness/searched stability is re-grounded, not hidden.
- Manual ladder constants: commit t>0.35, steer capture t<0.6 (both inherited
  byte-identical), rate 400°/s, MANUAL_SPIN_MAX 720, hold one-shot,
  pay = 30 + 90·n + round(t·70), n = COMPLETED half-turns.
- grindcheck: **527 laws / 168 mutants green at fdb76d8**. Pins: witness
  19380/t1035, searched 20342/t1023, RUN_V 11. New alias: `grindmanspin`.
- HUD-chip asserts in browser legs must wait for COMPLETION, not target change —
  at the boundary tick the chip still reads the old name (chip = completed).
- Prod probe doctrine: lazy chunk names live in the ENTRY JS manifest, not the
  HTML — grep `index-*.js` for `GrindCity-*.js`, then grep the chunk (an empty
  HTML grep burns minutes for nothing).
- Slot-a dev port 5173 — stop ONLY `scripts/devstop.sh 5173`. After pushes:
  `gh workflow run ci.yml --ref <branch>` (#3269). Worktree node_modules via
  `ln -sfn` from the main checkout.
- Board: https://jalfern.com/retrogames/forge
