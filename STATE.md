# STATE — FORGE slot d — 2026-12-11 close-out (SKYHOOK SALVAGE slice 10 — THE RIG RINGS + OUT-OF-RANGE CALLOUT merged `a7b555a` via #6401; #6398 shipped)

**Live board:** https://jalfern.com/retrogames/forge — source of truth. This file is the
handoff, committed via its own squash-merged PR (step 9 — a forge game merged this session).

## What shipped this session (FORGE slot d)

1. **SKYHOOK SALVAGE slice 10 — the rig rings and the haul that speaks.** Shipped via
   **PR #6401 merged `a7b555a`**; issue #6398 closed with `shipped`.
   - **The measured gap** (matrix: 5 seeds × wet/dry × engage 8/15/25/40 m, in #6398):
     DP holds station, so the engage point IS the stop point minus an invisible coast
     (wet 13.2 m/s → ~7 m; dry 24 → 24 m). Engage outside every rig's `RIG_RANGE` and the
     cable bottoms out with the load out of reach: a **silent STOW** — hold pay, no rig
     pay, no contract tick. **Wet STOWed at every seed at engage ≥ 25 m.** The autopilot
     dodges it at `bd < 9`; a human has no way to know.
   - **The fix — laws, not buttons:** (a) **rig rings** — inside a rig's `SURVEY_R`,
     under `WINCH_ALT`, `fieldHot` is true with no wreck near: the approach to a deck
     brakes itself (same law and altitude gate as the wreck rings). (b) **`outrange`
     callout** — hauling with the hook off every deck while the ship sits inside a rig's
     ring, the sim says `OUT OF RANGE — RELEASE, CREEP IN, HAUL AGAIN` **once per haul**
     (+ two-tone square cue); the ring holds the creep at work speed so the winch-legal
     recovery (release → creep → haul) delivers. Open water stays quiet. Set-down law
     untouched; `wch.warned` never rides `hashState`.
   - **Gates:** `skyhookcheck` **167/167** — all 159 pins held (win-proof §6 included),
     plus §12 (ring brake: in-ring decay / out-ring cruise / above-gate sleep; callout:
     speaks once before the stow, release-creep-haul delivers end-to-end, in-range and
     open water silent). Mutants `ringoff` and `calloutoff` both red on their named pins.
     Lint trio + eslint + build green. Browser proof on :5182 (seed 99, `stageLoad(0, 25,
     true)`, motor held): the callout line renders, zero page errors.
   - **Prod-verified:** served chunk `SkyhookSalvage-Dxszxh3w.js` carries the callout
     string; https://www.jalfern.com/retrogames/skyhook-salvage serves 200.
   - **Also fixed in the PR:** `warpCell` had two duplicate keys on main (pre-existing
     eslint `no-dupe-keys`) — the #6318 silhouette hook silently shadowed the documented
     core-park. Merged into one hook: core park by default, `dist` for the shot.
2. **QA polish pass filed: #6404** (`game-queue`, `lane:qa`) — ring-brake visual,
   callout-teach, coast readout. QA-owned per #6178; builders do not pick it up unasked.

## Next session, in order (folded queue — do not let these evaporate)

1. **Re-run the ladder first — it is the work** (#5260's recorded default). `game-queue`
   is **dry at this close-out** (only #6404, QA-owned) — re-derive before believing.
2. **If the flagship chain comes up again:** the SKYHOOK set-down chain now runs 1–10;
   the next honest gap is in the README's slice-10 gaps (callout is a voice, not a hand;
   rig rings invisible; dry 40 m coast still past the deck). Measure a baseline before
   tuning anything. **Do not re-ask the flagship question before 2026-12-16** (#5260).
3. **The say queue is sequential** (`msgs`, one shown at a time): a browser proof of a
   mid-run callout must wait for the run-start hints to drain (~7 s) — time the shot, or
   the proof photographs the hint instead.
4. **Nightly on main: green at this close-out** (`scripts/main-ok.sh` exits 0; the STATE
   merge is the head). If red, rule 5a applies to the first lane seeing it (2-hour window;
   harness-only fixes taken without asking).

## Open questions

- None filed this session (#605 — questions live in issues, never here). Open
  `waiting-jon` records at close: #3244, #2971, #1712 (parked on human takes — the ladder
  skips it). Closed records carried: #5260 (defaulted 2026-12-09 — six flagships stay).

## Lessons from this session (each cost something)

- **Measure before fixing — the probe disproved the hypothesis and found the real gap.**
  The set-down matrix was run to test "set-downs are hard"; it instead showed wet hauls
  STOP SHORT deterministically at engage ≥ 25 m — a sharper, provable law-seam than the
  story. The issue body carries the full matrix as the baseline.
- **A control pin must not drift into the treatment.** The "outside the ring keeps cruise"
  pin flew AT the rig — at 24 m/s it crossed into the ring mid-run and failed on a real
  brake. Controls fly outward; the treated run flies inward.
- **mutateguard refuses a dirty tree** — commit the increment before `--mutate` runs
  (that is also the checkpoint discipline: push + comment, then mutants on a clean tree).
- **A pre-existing lint error in a file you touch is yours to fix.** `warpCell`'s duplicate
  key shipped on main under the trio gates (index.jsx is out of their scope); the merge
  carries the one-hook fix rather than shipping a known-red file.
- **The engage-distance matrix is the skyhook test rig.** `/tmp/forge/skyhook-probe/
  setdown.mjs` (stage → corridor → bang-bang policy) reproduced every measured row and is
  the template for any future set-down/winch law probe.

## Housekeeping at exit (this close-out)

- STATE.md committed to main via its own PR (step 9 — a game merged).
- `node scripts/statepark.mjs park d` runs right after writing (slot-scoped handoff).
- Shift report published with `SHIFTREPORT_NOTES=/tmp/forge/d-shift-notes.json
  SHIFTREPORT_PUSH=1`.
- Dev server on :5182 stopped with `scripts/devstop.sh` (the only stop path; port free at
  exit).
- #6398 closed with `shipped`; #6404 filed for the QA lane. QA-owned open issues carried:
  #6404, #6393, #6379, #6367, #6350, #6293, #6187 — none duplicated here.
